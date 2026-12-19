"use client";

/**
 * The hero's 3D abacus: the lazily loaded chunk (three.js and React Three Fiber) behind AbacusLazy.
 *
 * - Orthographic camera, zoomed so the abacus fits its stage exactly like the SVG placeholder
 *   (framing.ts): seen straight on, the canvas matches it pixel for pixel, so the fade has no jump.
 * - `dpr` 1 to 1.5, neutral tone mapping (true brand gold), transparent background (the page and the
 *   CSS shadow show through), rendering on demand only.
 * - Setup runs in short steps (docs/PLAN.md, Phase 4 performance), each a task of its own: the
 *   renderer (creating a WebGL context blocks on the GPU process), the scene, the studio capture
 *   (drawn, then prefiltered), then one shader program per step, compiled in the background where
 *   the GPU can and drawn once while the canvas is still invisible, waiting for the GPU between
 *   steps instead of blocking the page. `onReady` fires once the first full frame is drawn.
 * - Off screen or in a hidden tab, `running` is false and nothing renders. A context lost while the
 *   canvas is on the page reports failure, and the SVG under the canvas takes over, at the same number
 *   (use-context-loss.ts: the context lost when the canvas is closed on purpose is no failure).
 */
import { Canvas, useThree, type RootState } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { NeutralToneMapping, type WebGLRenderTarget } from "three";
import type { MotionMode } from "@/lib/abacus/camera-motion";
import { fitScale } from "@/lib/abacus/framing";
import type { BeadHit } from "@/lib/abacus/hit-test";
import type { AbacusState } from "@/lib/abacus/model";
import { quietThreeConsole } from "@/lib/three/quiet-console";
import { AbacusScene } from "./AbacusScene";
import type { BeadAnimator } from "./bead-animator";
import { gpuIdle, nextTask } from "./gpu-tasks";
import { buildAbacusParts, type AbacusParts } from "./scene-parts";
import { drawStudio, prefilterStudio } from "./studio-lights";
import { useContextLossReporter } from "./use-context-loss";
import { usePreparedRenderer } from "./use-prepared-renderer";

// Before any canvas exists (docs/PLAN.md, D4).
quietThreeConsole();

export interface AbacusCanvasProps {
  rods: AbacusState;
  activeRod: number;
  animator: BeadAnimator;
  /** On screen in a visible tab: render on demand. Otherwise render nothing. */
  running: boolean;
  motion: MotionMode;
  /** A rod has keyboard focus: face straight on. */
  neutral: boolean;
  /** The intro has finished (phones may sway). */
  swayAllowed: boolean;
  onReady: () => void;
  onFailed: () => void;
  /** Leave out for a canvas that only shows (the still capture). */
  onTap?: (hit: BeadHit) => void;
  /** Keep the drawn frame readable (the still capture only). */
  preserveDrawingBuffer?: boolean;
}

/** Marks each setup step in the performance timeline, for the long-task probe and field data. */
const mark = (name: string) => performance.mark(`abacus:${name}`);

export interface WarmUpTarget extends Pick<RootState, "gl" | "scene" | "camera"> {
  parts: AbacusParts;
}

interface SetupContext extends WarmUpTarget {
  isCancelled: () => boolean;
}

/** The setup, one step per task: environment, then each shader program, then the first frame. */
async function warmUp(setup: SetupContext): Promise<WebGLRenderTarget | null> {
  const { gl, scene, camera, isCancelled } = setup;
  const context = gl.getContext() as WebGL2RenderingContext;
  mark("setup-start");
  await nextTask();
  if (isCancelled()) return null;

  const environment = await captureStudio(setup, context);
  if (!environment) return null;
  scene.environment = environment.texture;
  mark("environment");
  try {
    await gpuIdle(context);
    if (!isCancelled()) await warmPrograms(setup, context);
    if (isCancelled()) return environment;

    gl.render(scene, camera);
    await gpuIdle(context);
    mark("first-frame");
    return environment;
  } catch (error) {
    environment.dispose();
    throw error;
  }
}

/**
 * The studio capture in two steps, a GPU wait apart: drawing the panels, then prefiltering them.
 * Null if cancelled in between. The drawn cube map is freed either way.
 */
async function captureStudio({ gl, isCancelled }: SetupContext, context: WebGL2RenderingContext) {
  const studio = drawStudio(gl);
  mark("studio");
  try {
    await gpuIdle(context);
    return isCancelled() ? null : prefilterStudio(gl, studio);
  } finally {
    studio.dispose();
  }
}

/**
 * One shader program per step: each mesh alone in the scene, compiled in the background where the
 * GPU can, then drawn once while the canvas is still invisible. Every mesh shows again afterwards,
 * however the steps end.
 */
async function warmPrograms({ gl, scene, camera, parts, isCancelled }: SetupContext, context: WebGL2RenderingContext) {
  // Without this extension, compileAsync only waits a little, and three warns about it: compile,
  // then wait for the GPU, which is what the extension would have told us.
  const inBackground = gl.extensions.has("KHR_parallel_shader_compile");
  const { meshes } = parts;
  try {
    for (const mesh of parts.warmUpOrder) {
      for (const other of meshes) other.visible = other === mesh;
      if (inBackground) await gl.compileAsync(mesh, camera, scene);
      else gl.compile(mesh, camera, scene);
      await gpuIdle(context);
      if (isCancelled()) return;
      gl.render(scene, camera);
      mark(`program-${mesh.name}`);
      await gpuIdle(context);
      if (isCancelled()) return;
    }
  } finally {
    for (const mesh of meshes) mesh.visible = true;
  }
}

/**
 * Starts the setup on a renderer: `onReady` once the first frame is drawn, or `onFailed` if a step
 * throws, and the figure keeps its SVG instead (its `data-webgl` records it). Returns the
 * cancel, which stops the steps, reports nothing and frees the studio capture.
 */
export function startWarmUp(target: WarmUpTarget, onReady: () => void, onFailed: () => void): () => void {
  let cancelled = false;
  let environment: WebGLRenderTarget | null = null;
  void warmUp({ ...target, isCancelled: () => cancelled }).then(
    (made) => {
      if (cancelled) {
        made?.dispose();
        return;
      }
      environment = made;
      onReady();
    },
    () => {
      if (!cancelled) onFailed();
    },
  );
  return () => {
    cancelled = true;
    environment?.dispose();
  };
}

export interface WarmUpRunner {
  /**
   * Warms these parts, unless the warm-up is done. New parts before then (rods across 768px, a new
   * pointer) cancel the warm-up under way and start it again on them, so none of their shader
   * programs is left to compile on the main thread later. Parts after it reuse its programs.
   */
  warm(parts: AbacusParts): void;
  /** Stops a warm-up under way and frees the studio capture. */
  dispose(): void;
}

/** One renderer's warm-up, across the parts it is given (startWarmUp does each run). */
export function createWarmUpRunner(
  renderer: Omit<WarmUpTarget, "parts">,
  onReady: () => void,
  onFailed: () => void,
): WarmUpRunner {
  let warming: AbacusParts | null = null;
  let cancel: (() => void) | null = null;
  let ready = false;
  return {
    warm(parts) {
      if (ready || parts === warming) return;
      warming = parts;
      cancel?.();
      cancel = startWarmUp(
        { ...renderer, parts },
        () => {
          ready = true;
          onReady();
        },
        onFailed,
      );
    },
    dispose() {
      cancel?.();
      cancel = null;
    },
  };
}

/** The latest props, for effects that must not run again when they change. */
function useLatest<T>(value: T): RefObject<T> {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}

/**
 * The scene's meshes. The first ones are built in a task of their own, before the canvas mounts:
 * lathing the beads and bevelling the frame is a good part of a long task on a slow phone. Crossing
 * 768px (5 ↔ 9 rods) builds new ones at once, so the scene never draws the wrong number of rods.
 */
function useAbacusParts(rodCount: number, anisotropy: boolean): AbacusParts | null {
  const [parts, setParts] = useState<AbacusParts | null>(null);
  if (parts !== null && (parts.rodCount !== rodCount || parts.anisotropy !== anisotropy)) {
    setParts(buildAbacusParts(rodCount, { anisotropy }));
  }
  const firstBuild = parts === null;

  useEffect(() => {
    if (!firstBuild) return;
    let cancelled = false;
    void nextTask().then(() => {
      if (!cancelled) setParts(buildAbacusParts(rodCount, { anisotropy }));
    });
    return () => {
      cancelled = true;
    };
  }, [firstBuild, rodCount, anisotropy]);

  useEffect(() => () => parts?.dispose(), [parts]);
  return parts;
}

interface SceneRootProps extends Omit<AbacusCanvasProps, "preserveDrawingBuffer"> {
  parts: AbacusParts;
}

function SceneRoot(props: SceneRootProps) {
  const { parts, rods, activeRod, animator, running, motion, neutral, swayAllowed, onReady, onFailed, onTap } = props;
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const get = useThree((state) => state.get);
  const size = useThree((state) => state.size);
  const setFrameloop = useThree((state) => state.setFrameloop);
  const invalidate = useThree((state) => state.invalidate);
  const rodCount = rods.length;
  const [ready, setReady] = useState(false);
  const latest = useLatest({ onReady, onFailed, animator, activeRod });
  const runner = useRef<WarmUpRunner | null>(null);

  useLayoutEffect(() => {
    if (size.width <= 0 || size.height <= 0) return;
    const fitted = get().camera;
    fitted.zoom = fitScale(size.width, size.height, rodCount);
    fitted.updateProjectionMatrix();
    invalidate();
  }, [get, size.width, size.height, rodCount, invalidate]);

  // One warm-up per renderer: the parts it finishes on warm every shader the later ones reuse.
  useEffect(() => {
    const created = createWarmUpRunner(
      { gl, scene, camera },
      () => {
        setReady(true);
        latest.current.onReady();
      },
      () => latest.current.onFailed(),
    );
    runner.current = created;
    return () => {
      created.dispose();
      runner.current = null;
      setReady(false);
    };
  }, [gl, scene, camera, latest]);

  // The warm-up draws with the renderer itself, not the frame loop, so the beads go in place first.
  useEffect(() => {
    parts.updateBeads(latest.current.animator, latest.current.activeRod);
    runner.current?.warm(parts);
  }, [parts, gl, scene, camera, latest]);

  useEffect(() => {
    if (!ready) return;
    setFrameloop(running ? "demand" : "never");
    if (running) invalidate();
  }, [ready, running, setFrameloop, invalidate]);

  return (
    <AbacusScene
      parts={parts}
      rods={rods}
      activeRod={activeRod}
      animator={animator}
      onTap={onTap}
      mode={motion}
      neutral={neutral}
      swayAllowed={swayAllowed}
      running={running}
    />
  );
}

/** Until the renderer is ready: with no size, React Three Fiber makes no renderer of its own. */
const OUT_OF_LAYOUT = { display: "none" } as const;

export default function AbacusCanvas(props: AbacusCanvasProps) {
  const parts = useAbacusParts(props.rods.length, props.motion === "tilt");
  return parts === null ? null : <PreparedCanvas parts={parts} {...props} />;
}

/** The canvas, configured once its renderer is ready (use-prepared-renderer.ts). */
function PreparedCanvas({ preserveDrawingBuffer = false, onFailed, ...scene }: AbacusCanvasProps & SceneRootProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = usePreparedRenderer(canvas, preserveDrawingBuffer, onFailed);
  const watchContextLoss = useContextLossReporter(onFailed);
  return (
    <Canvas
      ref={canvas}
      style={renderer ? undefined : OUT_OF_LAYOUT}
      orthographic
      camera={{ position: [0, 0, 10], near: 0.1, far: 20, zoom: 1 }}
      dpr={[1, 1.5]}
      frameloop="never"
      resize={{ scroll: false }}
      gl={renderer ?? undefined}
      onCreated={({ gl }) => {
        // Here rather than in the factory: React Three Fiber sets its own tone mapping on a renderer
        // from a factory. Neutral keeps the brand colours true (studio-lights.ts).
        gl.toneMapping = NeutralToneMapping;
        // Reading every shader's log forces the page to wait for the GPU; production skips it.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        watchContextLoss(gl.domElement, gl.getContext().isContextLost());
      }}
    >
      <SceneRoot onFailed={onFailed} {...scene} />
    </Canvas>
  );
}
