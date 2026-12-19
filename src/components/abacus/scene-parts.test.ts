import { afterEach, describe, expect, it } from "vitest";
import { Box3, Color, Matrix4, Vector3, type BufferGeometry, type InstancedMesh, type MeshBasicMaterial } from "three";
import { BEAD_GAP } from "@/lib/abacus/bead-shape";
import { ABACUS_LAYOUT, abacusGeometry, backPanel } from "@/lib/abacus/layout";
import { numberToRods } from "@/lib/abacus/model";
import { BEADS_PER_ROD, BeadAnimator } from "./bead-animator";
import { FRAME_DEPTH, SCENE_COLOURS, beadGeometry, buildAbacusParts, frameGeometry, type AbacusParts } from "./scene-parts";

const triangles = (geometry: BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;
const size = (geometry: BufferGeometry) => {
  geometry.computeBoundingBox();
  return (geometry.boundingBox as Box3).getSize(new Vector3());
};

let parts: AbacusParts | null = null;
afterEach(() => {
  parts?.dispose();
  parts = null;
});

describe("buildAbacusParts", () => {
  it("draws the whole abacus in five instanced draw calls, within the triangle budget", () => {
    parts = buildAbacusParts(9, { anisotropy: true });

    const total = parts.meshes.reduce((sum, mesh) => sum + triangles(mesh.geometry) * mesh.count, 0);
    expect(total).toBeLessThanOrEqual(60_000);
    expect(parts.meshes).toHaveLength(5);
    expect(parts.root.children.filter((child) => (child as InstancedMesh).isInstancedMesh)).toEqual(parts.meshes);
  });

  it("backs the window with an opaque, unlit ivory panel just behind the frame", () => {
    parts = buildAbacusParts(9, { anisotropy: false });
    const material = parts.panel.material as MeshBasicMaterial;
    const box = size(parts.panel.geometry);
    const centre = (parts.panel.geometry.boundingBox as Box3).getCenter(new Vector3());
    const { left, right, bottom, top } = backPanel(9);

    // Unlit and outside tone mapping, so it is exactly the token's colour, like the SVG's panel.
    expect(material.isMeshBasicMaterial).toBe(true);
    expect(material.toneMapped).toBe(false);
    expect(material.transparent).toBe(false);
    expect(`#${material.color.getHexString()}`).toBe(SCENE_COLOURS["ivory-deep"]);
    expect([box.x, box.y]).toEqual([expect.closeTo(right - left, 6), expect.closeTo(top - bottom, 6)]);
    expect([centre.x, centre.y]).toEqual([expect.closeTo((left + right) / 2, 6), expect.closeTo((top + bottom) / 2, 6)]);
    expect(centre.z).toBeLessThan(-FRAME_DEPTH / 2);
  });

  it("gives every rod five beads and marks every third rod from the units rod", () => {
    parts = buildAbacusParts(9, { anisotropy: false });

    expect(parts.beads.count).toBe(9 * BEADS_PER_ROD);
    expect(parts.rods.count).toBe(9);
    expect(parts.marks.count).toBe(3);
  });

  it("warms two shader programs on phones and three on desktop, the lit ones first", () => {
    parts = buildAbacusParts(5, { anisotropy: false });
    expect(parts.warmUpOrder.map((mesh) => mesh.name)).toEqual(["frame", "panel"]);
    parts.dispose();

    parts = buildAbacusParts(5, { anisotropy: true });
    expect(parts.warmUpOrder.map((mesh) => mesh.name)).toEqual(["frame", "rods", "panel"]);
  });

  it("records what it was built for, so the canvas knows when to build again", () => {
    parts = buildAbacusParts(5, { anisotropy: true });

    expect(parts.rodCount).toBe(5);
    expect(parts.anisotropy).toBe(true);
  });

  it("frees the meshes' instance buffers when disposed, not only their geometry and materials", () => {
    const built = buildAbacusParts(5, { anisotropy: true });
    const freed: string[] = [];
    for (const mesh of built.meshes) {
      mesh.addEventListener("dispose", () => freed.push(mesh.name));
    }

    built.dispose();
    expect(freed.toSorted()).toEqual(["beads", "frame", "marks", "panel", "rods"]);
  });

  it("keeps the hit plane invisible, over the frame's window", () => {
    parts = buildAbacusParts(5, { anisotropy: false });
    const g = abacusGeometry(5);
    const plane = size(parts.hitPlane.geometry);

    expect((parts.hitPlane.material as { visible: boolean }).visible).toBe(false);
    expect(plane.x).toBeCloseTo(g.innerRight - g.innerLeft, 6);
    expect(plane.y).toBeCloseTo(g.innerTop - g.innerBottom, 6);
  });

  it("puts the beads where the animator says and paints only the active rod's upper bead red", () => {
    parts = buildAbacusParts(5, { anisotropy: false });
    const animator = new BeadAnimator(numberToRods(627, 5));

    parts.updateBeads(animator, 2);

    // Instance colours are stored as 32-bit floats, so compare them as rounded hex.
    const red = new Color(SCENE_COLOURS.red).getHexString();
    const colours = Array.from({ length: parts.beads.count }, (_, index) => {
      const colour = new Color();
      parts?.beads.getColorAt(index, colour);
      return colour.getHexString() === red;
    });
    expect(colours.filter(Boolean)).toHaveLength(1);
    expect(colours[2 * BEADS_PER_ROD]).toBe(true);

    const matrix = new Matrix4();
    parts.beads.getMatrixAt(7, matrix);
    expect(new Vector3().setFromMatrixPosition(matrix).y).toBeCloseTo(animator.y(7), 9);
    animator.dispose();
  });
});

describe("silhouettes match the SVG placeholder", () => {
  it("frames the same outer box, bevel included", () => {
    const g = abacusGeometry(9);
    const frame = size(frameGeometry(9));

    expect(frame.x).toBeCloseTo(g.width, 6);
    expect(frame.y).toBeCloseTo(g.height, 6);
    expect(frame.z).toBeCloseTo(FRAME_DEPTH, 6);
  });

  it("lathes beads as wide as the layout and a hairline shorter than a slot", () => {
    const bead = size(beadGeometry());

    expect(bead.x).toBeCloseTo(ABACUS_LAYOUT.beadWidth, 2);
    expect(bead.y).toBeCloseTo(ABACUS_LAYOUT.beadHeight - BEAD_GAP, 6);
  });
});
