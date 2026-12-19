/**
 * The 3D soroban's meshes, built in code from the same layout as the SVG placeholder (DESIGN.md §5):
 * a lacquered navy frame, gold rods, glossy gold bicone beads and one red bead, in front of an ivory
 * back panel. No model files, no textures. Five draw calls: everything that repeats is instanced.
 *
 * Every lit part is a MeshPhysicalMaterial with clearcoat, instancing and instance colours, so on
 * phones one shader program draws them all: one compile instead of four. Desktop adds anisotropy to
 * the rods (brushed metal), which costs a second program. The back panel is unlit, a small program
 * of its own, so it is exactly its token's colour, like the SVG's panel: the fade has no jump.
 *
 * Seen straight on, through the orthographic camera, every silhouette matches the SVG: the frame's
 * bevel grows outward from an outline inset by the bevel, and the beads are lathed from the SVG's
 * own bead outline (bead-shape.ts).
 */
import {
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  PlaneGeometry,
  Shape,
  Vector2,
  type BufferGeometry,
  type Material,
} from "three";
import { beadLatheProfile } from "@/lib/abacus/bead-shape";
import { FRAME_CORNER_RADIUS, UNIT_MARK, hasUnitMark } from "@/lib/abacus/framing";
import { ABACUS_LAYOUT, abacusGeometry, backPanel, rodCentreX } from "@/lib/abacus/layout";
import { BEADS_PER_ROD, type BeadAnimator } from "./bead-animator";

/** The brand colours the scene uses (DESIGN.md §2; tests/unit/design-tokens.test.ts checks them). */
export const SCENE_COLOURS = {
  "navy-800": "#0a0f6a",
  gold: "#ffd23f",
  "gold-soft": "#ffe48a",
  red: "#e5231b",
  "ivory-deep": "#f3efe4",
} as const;

/** Front to back, deeper than a bead (0.86 across), so the beads sit inside the frame. */
export const FRAME_DEPTH = 0.9;
const FRAME_BEVEL = 0.045;
/** The back panel sits this far behind the frame's back face, so the two never share a depth. */
const PANEL_GAP = 0.01;
const BEAD_RADIAL_SEGMENTS = 24;
const ROD_RADIAL_SEGMENTS = 12;
const CORNER_SEGMENTS = 8;
/** The rods run a little way into the frame, so no gap shows when the abacus turns. */
const ROD_OVERLAP = 0.05;
const MARK_THICKNESS = 0.02;
const FRONT_Z = FRAME_DEPTH / 2;

export interface AbacusParts {
  /** What these parts were built for: the canvas builds new ones when either changes. */
  readonly rodCount: number;
  readonly anisotropy: boolean;
  /** Everything, centred on the origin like the layout. */
  root: Group;
  frame: InstancedMesh;
  rods: InstancedMesh;
  marks: InstancedMesh;
  beads: InstancedMesh;
  /** Opaque, behind the beads: the window shows ivory, never what is behind the abacus. */
  panel: InstancedMesh;
  /** Every mesh that draws, one draw call each. */
  meshes: readonly InstancedMesh[];
  /**
   * Invisible, over the frame's window: catches presses for the hit test (hit-test.ts). Not in
   * `root`: the scene mounts it on its own, as React Three Fiber only routes events to the objects
   * it renders itself.
   */
  hitPlane: Mesh;
  /** One mesh per shader program, in the order the canvas warms them, one per task. */
  warmUpOrder: InstancedMesh[];
  /** Copies the animator's bead positions into the instances and paints the active rod's upper bead red. */
  updateBeads(animator: BeadAnimator, activeRod: number): void;
  dispose(): void;
}

export interface PartsOptions {
  /** Brushed rods: desktop only, as it costs a second shader program. */
  anisotropy: boolean;
}

/** A rounded rectangle, as the frame's outline. */
function roundedRect(left: number, bottom: number, right: number, top: number, radius: number): Shape {
  const shape = new Shape();
  shape.moveTo(left + radius, bottom);
  shape.lineTo(right - radius, bottom);
  shape.absarc(right - radius, bottom + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(right, top - radius);
  shape.absarc(right - radius, top - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(left + radius, top);
  shape.absarc(left + radius, top - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(left, bottom + radius);
  shape.absarc(left + radius, bottom + radius, radius, Math.PI, (3 * Math.PI) / 2, false);
  return shape;
}

function rectPath(left: number, bottom: number, right: number, top: number): Path {
  return new Path([new Vector2(left, bottom), new Vector2(left, top), new Vector2(right, top), new Vector2(right, bottom)]);
}

/** The frame and beam as one extruded shape with two windows (upper and lower deck). */
export function frameGeometry(rodCount: number): BufferGeometry {
  const g = abacusGeometry(rodCount);
  const b = FRAME_BEVEL;
  const outer = roundedRect(-g.width / 2 + b, -g.height / 2 + b, g.width / 2 - b, g.height / 2 - b, FRAME_CORNER_RADIUS - b);
  // The bevel grows the solid into each window too, so the windows start larger by the bevel.
  outer.holes.push(rectPath(g.innerLeft - b, g.beamTop - b, g.innerRight + b, g.innerTop + b));
  outer.holes.push(rectPath(g.innerLeft - b, g.innerBottom - b, g.innerRight + b, g.beamBottom + b));
  const depth = FRAME_DEPTH - 2 * b;
  const geometry = new ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: CORNER_SEGMENTS,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** One bead, lathed around its rod (the y axis) from the SVG's bead outline. */
export function beadGeometry(): BufferGeometry {
  const profile = beadLatheProfile().map(({ x, y }) => new Vector2(x, y));
  return new LatheGeometry(profile, BEAD_RADIAL_SEGMENTS);
}

function rodGeometry(): BufferGeometry {
  const g = abacusGeometry(1);
  const length = g.innerTop - g.innerBottom + 2 * ROD_OVERLAP;
  return new CylinderGeometry(ABACUS_LAYOUT.rodRadius, ABACUS_LAYOUT.rodRadius, length, ROD_RADIAL_SEGMENTS, 1, true);
}

function markGeometry(): BufferGeometry {
  const geometry = new CylinderGeometry(UNIT_MARK.radius, UNIT_MARK.radius, MARK_THICKNESS, 16);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

/** The back panel (layout.ts), just behind the frame's back face. */
function panelGeometry(rodCount: number): BufferGeometry {
  const { left, right, bottom, top } = backPanel(rodCount);
  const geometry = new PlaneGeometry(right - left, top - bottom);
  geometry.translate((left + right) / 2, (bottom + top) / 2, -FRAME_DEPTH / 2 - PANEL_GAP);
  return geometry;
}

function sceneMaterials({ anisotropy }: PartsOptions) {
  // White base colours: the instance colours carry the brand colours. Only uniforms differ between
  // these (no new defines), so they share a shader program.
  const bead = new MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
  // Lacquer: little reflection face-on, so the room does not grey the navy; a sheen on the bevels.
  const frame = new MeshPhysicalMaterial({
    roughness: 0.5,
    specularIntensity: 0.4,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });
  const rod = new MeshPhysicalMaterial({
    metalness: 1,
    roughness: 0.3,
    clearcoat: 0.3,
    clearcoatRoughness: 0.2,
    ...(anisotropy ? { anisotropy: 0.75, anisotropyRotation: Math.PI / 2 } : {}),
  });
  // Unlit and outside tone mapping (which would dim a colour this light): exactly the token's colour.
  const panel = new MeshBasicMaterial({ color: SCENE_COLOURS["ivory-deep"], toneMapped: false });
  return { bead, frame, rod, panel };
}

function instanced(geometry: BufferGeometry, material: Material, count: number, name: string): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = name;
  // The parts never leave the camera's view, and culling would test a bounding sphere every frame.
  mesh.frustumCulled = false;
  return mesh;
}

function paint(mesh: InstancedMesh, colour: string) {
  const color = new Color(colour);
  for (let index = 0; index < mesh.count; index += 1) mesh.setColorAt(index, color);
}

export function buildAbacusParts(rodCount: number, options: PartsOptions): AbacusParts {
  const g = abacusGeometry(rodCount);
  const materials = sceneMaterials(options);
  const geometries = [frameGeometry(rodCount), rodGeometry(), markGeometry(), beadGeometry(), panelGeometry(rodCount)];
  const [frameGeo, rodGeo, markGeo, beadGeo, panelGeo] = geometries;
  const matrix = new Matrix4();

  const frame = instanced(frameGeo, materials.frame, 1, "frame");
  frame.setMatrixAt(0, matrix.identity());
  paint(frame, SCENE_COLOURS["navy-800"]);

  const panel = instanced(panelGeo, materials.panel, 1, "panel");
  panel.setMatrixAt(0, matrix.identity());

  const rods = instanced(rodGeo, materials.rod, rodCount, "rods");
  const rodY = (g.innerTop + g.innerBottom) / 2;
  for (let rod = 0; rod < rodCount; rod += 1) rods.setMatrixAt(rod, matrix.makeTranslation(rodCentreX(rod, rodCount), rodY, 0));
  paint(rods, SCENE_COLOURS.gold);

  const markedRods = Array.from({ length: rodCount }, (_, rod) => rod).filter((rod) => hasUnitMark(rod, rodCount));
  // Lacquered like the beads: a metal disc facing the camera would mirror the dim room behind it.
  const marks = instanced(markGeo, materials.bead, markedRods.length, "marks");
  const beamY = (g.beamTop + g.beamBottom) / 2;
  markedRods.forEach((rod, index) => {
    marks.setMatrixAt(index, matrix.makeTranslation(rodCentreX(rod, rodCount), beamY, FRONT_Z + MARK_THICKNESS / 2));
  });
  paint(marks, SCENE_COLOURS["gold-soft"]);

  const beads = instanced(beadGeo, materials.bead, rodCount * BEADS_PER_ROD, "beads");
  paint(beads, SCENE_COLOURS.gold);

  const hitPlane = new Mesh(
    new PlaneGeometry(g.innerRight - g.innerLeft, g.innerTop - g.innerBottom),
    new MeshBasicMaterial({ visible: false }),
  );
  hitPlane.position.set(0, (g.innerTop + g.innerBottom) / 2, 0);
  hitPlane.name = "hit-plane";

  const meshes = [panel, frame, rods, marks, beads];
  const root = new Group();
  root.add(...meshes);

  const gold = new Color(SCENE_COLOURS.gold);
  const red = new Color(SCENE_COLOURS.red);

  return {
    rodCount,
    anisotropy: options.anisotropy,
    root,
    frame,
    rods,
    marks,
    beads,
    panel,
    meshes,
    hitPlane,
    warmUpOrder: options.anisotropy ? [frame, rods, panel] : [frame, panel],
    updateBeads(animator, activeRod) {
      for (let index = 0; index < beads.count; index += 1) {
        const rod = Math.floor(index / BEADS_PER_ROD);
        beads.setMatrixAt(index, matrix.makeTranslation(rodCentreX(rod, rodCount), animator.y(index), 0));
        beads.setColorAt(index, index === activeRod * BEADS_PER_ROD ? red : gold);
      }
      beads.instanceMatrix.needsUpdate = true;
      if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
    },
    dispose() {
      // The meshes hold their instance buffers on the GPU: only their own dispose() frees them.
      for (const mesh of meshes) mesh.dispose();
      for (const geometry of geometries) geometry.dispose();
      hitPlane.geometry.dispose();
      (hitPlane.material as Material).dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
