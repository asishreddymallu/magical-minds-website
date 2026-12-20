/**
 * The Stars finale's three.js scene, for the development renderer only (page.tsx): the hero's own
 * abacus parts, studio lights and neutral tone mapping, then the dust, the halo and the logo from
 * lib/journey/stardust.ts. Nothing here ships to visitors: they get the frames as images.
 *
 * Two passes a frame. The abacus draws into a render target, then lies over the night sky at the
 * frame's abacus opacity, so the frame, rods and back panel fade as one picture (fading each material
 * on its own would let the ivory panel show through the frame). The halo, the logo and the dust draw
 * over it, in that order, with no depth test. The logo is exactly FINALE.logoSize of the frame wide,
 * centred: at 1,080px that is its own 512px, one texel to a pixel, so it stays sharp (D12).
 *
 * The sky is always opaque navy-950: frames with an alpha channel weighed two to three times as much
 * in the Phase 5d trial (the dust's soft edges cost most in the alpha plane).
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { buildAbacusParts } from "@/components/abacus/scene-parts";
import { drawStudio, prefilterStudio } from "@/components/abacus/studio-lights";
import {
  FINALE,
  FINALE_COLOURS,
  finaleBeads,
  worldPerFrame,
  type FinaleFrame,
  type Speck,
} from "@/lib/journey/stardust";

export interface FinaleScene {
  draw(frame: FinaleFrame): void;
  dispose(): void;
}

/** As the hero's camera (AbacusCanvas.tsx): in front of everything, looking straight on. */
const CAMERA = { z: 10, near: 0.1, far: 20 } as const;
const ABACUS_SAMPLES = 4;
/** A speck's sprite is this many times its glow across, so the glow's soft edge is never clipped. */
const SPRITE_SPREAD = 3;
/** The halo, in frame units: the logo's disc (its opaque pixels reach 255.4 of its 256px radius) and how far past it the glow falls to nothing. */
const HALO = { rim: FINALE.logoSize / 2, spread: 0.11 } as const;

const DUST_VERTEX = /* glsl */ `
  attribute float size;
  attribute vec4 tint;
  varying vec4 vTint;
  void main() {
    vTint = tint;
    gl_PointSize = size;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** A soft round glow, its half-strength edge at a third of the sprite's radius; sRGB in, added on. */
const DUST_FRAGMENT = /* glsl */ `
  varying vec4 vTint;
  void main() {
    vec2 offset = gl_PointCoord - 0.5;
    float glow = exp(-dot(offset, offset) * 25.0) * vTint.a;
    gl_FragColor = vec4(vTint.rgb * glow, glow);
  }
`;

const HALO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Gold-soft light added to the night sky in linear light, as a glow adds to the dark, then encoded:
 * mixed in sRGB instead, gold over navy turns grey. Opaque, so it may only show over the bare sky
 * (stardust.test.ts: never while the abacus does). Full under the logo, falling off past its rim.
 */
const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 night;
  uniform vec3 glow;
  uniform float strength;
  uniform float side;
  uniform float rim;
  uniform float spread;
  varying vec2 vUv;
  void main() {
    float reach = length(vUv - 0.5) * side;
    float falloff = 1.0 - smoothstep(rim - 0.25 * spread, rim + spread, reach);
    gl_FragColor = vec4(night + glow * strength * falloff * falloff, 1.0);
    #include <colorspace_fragment>
  }
`;

const ABACUS_FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform float opacity;
  varying vec2 vUv;
  void main() {
    vec4 texel = texture2D(map, vUv);
    vec3 colour = texel.a > 0.0 ? texel.rgb / texel.a : vec3(0.0);
    gl_FragColor = vec4(colour, texel.a * opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface AbacusPass {
  readonly target: WebGLRenderTarget;
  draw(frame: FinaleFrame): void;
  dispose(): void;
}

/** The hero's abacus at 1,764, each bead scaled as the frame says, drawn into a render target. */
function createAbacusPass(renderer: WebGLRenderer, camera: OrthographicCamera, size: number): AbacusPass {
  const scene = new Scene();
  const parts = buildAbacusParts(FINALE.rodCount, { anisotropy: true });
  scene.add(parts.root);
  const studio = drawStudio(renderer);
  const environment = prefilterStudio(renderer, studio);
  studio.dispose();
  scene.environment = environment.texture;
  const target = new WebGLRenderTarget(size, size, { samples: ABACUS_SAMPLES, type: HalfFloatType, colorSpace: LinearSRGBColorSpace });
  const beads = finaleBeads();
  const world = worldPerFrame();
  const [gold, red] = [new Color(FINALE_COLOURS.gold), new Color(FINALE_COLOURS.red)];
  const [matrix, position, turn, scale] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3()];
  return {
    target,
    draw(frame) {
      beads.forEach((bead, index) => {
        position.set(bead.centre.x * world, bead.centre.y * world, 0);
        parts.beads.setMatrixAt(index, matrix.compose(position, turn, scale.setScalar(frame.beadScale[index])));
        parts.beads.setColorAt(index, bead.red ? red : gold);
      });
      parts.beads.instanceMatrix.needsUpdate = true;
      if (parts.beads.instanceColor) parts.beads.instanceColor.needsUpdate = true;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    },
    dispose() {
      parts.dispose();
      environment.dispose();
      target.dispose();
    },
  };
}

/**
 * The abacus pass, laid over the frame at the abacus's opacity, tone mapped as the hero is. The pass
 * holds linear light with its antialiased edges premultiplied (cleared to nothing, resolved from four
 * samples): divided back out here, so the edges blend with the sky as the hero's canvas does.
 */
function abacusLayer(target: WebGLRenderTarget, world: number): Mesh<PlaneGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    vertexShader: HALO_VERTEX,
    fragmentShader: ABACUS_FRAGMENT,
    uniforms: { map: { value: target.texture }, opacity: { value: 1 } },
    transparent: true,
    toneMapped: true,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(world, world), material);
  mesh.renderOrder = 0;
  return mesh;
}

function haloLayer(world: number): Mesh<PlaneGeometry, ShaderMaterial> {
  const side = 2 * (HALO.rim + HALO.spread);
  const material = new ShaderMaterial({
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    uniforms: {
      // Colours as linear light (three.js converts hex from sRGB).
      night: { value: new Color(FINALE_COLOURS.night) },
      glow: { value: new Color(FINALE_COLOURS.glow) },
      strength: { value: 0 },
      side: { value: side },
      rim: { value: HALO.rim },
      spread: { value: HALO.spread },
    },
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(side * world, side * world), material);
  mesh.renderOrder = 1;
  return mesh;
}

function logoLayer(image: TexImageSource, world: number): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  const material = new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false });
  const side = FINALE.logoSize * world;
  const mesh = new Mesh(new PlaneGeometry(side, side), material);
  mesh.renderOrder = 2;
  return mesh;
}

interface DustLayer {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  update(frame: FinaleFrame): void;
}

/** One point sprite per speck, added on (premultiplied), so where specks crowd they glow brighter. */
function dustLayer(specks: readonly Speck[], world: number, size: number): DustLayer {
  const count = specks.length;
  const attribute = (itemSize: number) => new BufferAttribute(new Float32Array(count * itemSize), itemSize).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", attribute(3));
  geometry.setAttribute("size", attribute(1));
  geometry.setAttribute("tint", attribute(4));
  const material = new ShaderMaterial({
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
  });
  const points = new Points(geometry, material);
  points.renderOrder = 3;
  points.frustumCulled = false;
  return {
    points,
    update(frame) {
      const [position, sprite, tint] = ["position", "size", "tint"].map((name) => geometry.getAttribute(name) as BufferAttribute);
      frame.specks.forEach(({ x, y, size: across, alpha, colour }, index) => {
        position.setXYZ(index, x * world, y * world, 0);
        sprite.setX(index, across * size * SPRITE_SPREAD);
        tint.setXYZW(index, colour[0] / 255, colour[1] / 255, colour[2] / 255, alpha);
      });
      for (const changed of [position, sprite, tint]) changed.needsUpdate = true;
    },
  };
}

/** The renderer and both passes on `canvas`, `size` pixels square at device pixel ratio 1. */
export function createFinaleScene(canvas: HTMLCanvasElement, logo: TexImageSource, specks: readonly Speck[], size: number): FinaleScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.toneMapping = NeutralToneMapping;
  const world = worldPerFrame();
  const camera = new OrthographicCamera(-world / 2, world / 2, world / 2, -world / 2, CAMERA.near, CAMERA.far);
  camera.position.z = CAMERA.z;
  const abacus = createAbacusPass(renderer, camera, size);
  const layer = abacusLayer(abacus.target, world);
  const halo = haloLayer(world);
  const logoMesh = logoLayer(logo, world);
  const dust = dustLayer(specks, world, size);
  const scene = new Scene();
  scene.add(layer, halo, logoMesh, dust.points);
  const night = new Color(FINALE_COLOURS.night);
  return {
    draw(frame) {
      abacus.draw(frame);
      layer.material.uniforms.opacity.value = frame.abacus;
      layer.visible = frame.abacus > 0;
      halo.material.uniforms.strength.value = frame.halo;
      halo.visible = frame.halo > 0;
      logoMesh.material.opacity = frame.logo;
      logoMesh.visible = frame.logo > 0;
      dust.update(frame);
      renderer.setClearColor(night, 1);
      renderer.render(scene, camera);
    },
    dispose() {
      abacus.dispose();
      for (const mesh of [layer, halo, logoMesh, dust.points]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      logoMesh.material.map?.dispose();
      renderer.dispose();
    },
  };
}
