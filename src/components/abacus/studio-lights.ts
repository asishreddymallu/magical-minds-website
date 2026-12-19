/**
 * The abacus's lighting: a few glowing panels, like a photo studio's soft boxes (the "Lightformers"
 * of docs/PLAN.md), captured once into an environment map. No HDR file, no CDN: the panels are built
 * here and the capture runs on the visitor's GPU in two steps of the canvas setup (drawing the
 * panels, then prefiltering them), each short enough to stay under a long task on a slow phone.
 *
 * Every material lights itself from this map, diffuse and reflections alike, under neutral tone
 * mapping. The intensities are tuned so a bead's face reads as the brand gold (#ffd23f) with a soft
 * highlight across its top, and so the navy lacquer shows a sheen rather than going flat.
 */
import {
  Color,
  CubeCamera,
  DoubleSide,
  HalfFloatType,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  WebGLCubeRenderTarget,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";

interface StudioPanel {
  width: number;
  height: number;
  /** Linear radiance: above 1 is brighter than white paper. */
  intensity: number;
  position: readonly [number, number, number];
}

/**
 * The panels, in world units around the abacus (which spans about 10 × 4 at the origin). Seen
 * front-on, a bead's upper cone faces up and mirrors what is above and behind it; its lower cone
 * faces down; only the rounded rim faces the camera. So:
 */
export const STUDIO_PANELS: readonly StudioPanel[] = [
  // Top soft box, above and a little behind: the soft sheen across every upper cone.
  { width: 16, height: 6, intensity: 3.6, position: [0, 9, -3] },
  // A thin, bright strip above the camera: the fine line of light along each bead's rim.
  { width: 18, height: 1.2, intensity: 8, position: [0, 5, 9] },
  // Fill from below the camera, so the lower cones stay warm gold rather than olive.
  { width: 16, height: 5, intensity: 1.8, position: [0, -6, 7] },
  // Two tall strips for bright edges on the bevels, the rods and the beads' sides.
  { width: 2, height: 10, intensity: 2.5, position: [-9, 1, 2] },
  { width: 2, height: 10, intensity: 2, position: [9, 1, 2] },
];

/**
 * The room around the panels. With the panels it lights a bead's upper cone to about 1.25 (#f5cb43
 * after neutral tone mapping: the brand gold, #ffd23f, as near as neutral tone mapping comes), its
 * lower cone to about 0.75 (a deeper gold), and the frame's face to about 1 (#090e6a: navy-800).
 */
export const STUDIO_ROOM = 0.45;

/**
 * The cube map's face, in pixels: the size PMREMGenerator works at, so prefiltering copies the
 * capture texel for texel. Together the two steps give what one `fromScene()` call would.
 */
const STUDIO_CUBE_SIZE = 256;
const STUDIO_NEAR = 0.1;
const STUDIO_FAR = 50;

/**
 * Step 1 of the capture: the panels drawn into a cube map around the abacus, in half floats so the
 * panels keep their brighter-than-white radiance. Free it once prefiltered.
 */
export function drawStudio(renderer: WebGLRenderer): WebGLCubeRenderTarget {
  const scene = new Scene();
  scene.background = new Color().setScalar(STUDIO_ROOM);
  const geometry = new PlaneGeometry(1, 1);
  const materials = STUDIO_PANELS.map((panel) => {
    const material = new MeshBasicMaterial({
      color: new Color().setScalar(panel.intensity),
      side: DoubleSide,
      toneMapped: false,
    });
    const mesh = new Mesh(geometry, material);
    mesh.scale.set(panel.width, panel.height, 1);
    mesh.position.set(...panel.position);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    return material;
  });

  const cube = new WebGLCubeRenderTarget(STUDIO_CUBE_SIZE, {
    type: HalfFloatType,
    colorSpace: LinearSRGBColorSpace,
    generateMipmaps: false,
  });
  new CubeCamera(STUDIO_NEAR, STUDIO_FAR, cube).update(renderer, scene);
  geometry.dispose();
  for (const material of materials) material.dispose();
  return cube;
}

/**
 * Step 2: the drawn studio prefiltered into an environment map for every roughness (PMREM). Dispose
 * of it with the canvas; the cube map stays the caller's to free.
 */
export function prefilterStudio(renderer: WebGLRenderer, studio: WebGLCubeRenderTarget): WebGLRenderTarget {
  const generator = new PMREMGenerator(renderer);
  try {
    return generator.fromCubemap(studio.texture);
  } finally {
    generator.dispose();
  }
}
