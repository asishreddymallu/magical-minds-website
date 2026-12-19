import { describe, expect, it } from "vitest";
import { motionModeFor, SWAY, SWAY_QUERY, swayYaw, TILT, TILT_QUERY, tiltFromPointer } from "./camera-motion";

const VIEWPORT = { width: 1440, height: 900 };
const CENTRE = { x: 1000, y: 450 };
const degrees = (radians: number) => (radians * 180) / Math.PI;

describe("tiltFromPointer", () => {
  it("faces straight ahead when the cursor is over the abacus's centre", () => {
    const tilt = tiltFromPointer(CENTRE, CENTRE, VIEWPORT);
    expect(tilt.yaw).toBeCloseTo(0);
    expect(tilt.pitch).toBeCloseTo(0);
  });

  it("turns toward the cursor: right turns it right, up tips it up", () => {
    const right = tiltFromPointer({ x: CENTRE.x + 200, y: CENTRE.y }, CENTRE, VIEWPORT);
    expect(right.yaw).toBeGreaterThan(0);
    const up = tiltFromPointer({ x: CENTRE.x, y: CENTRE.y - 200 }, CENTRE, VIEWPORT);
    // Three's rotation.x: a negative angle tips the front face upward.
    expect(up.pitch).toBeLessThan(0);
  });

  it("never goes past 6° of yaw or 4° of pitch, however far the cursor goes", () => {
    const far = tiltFromPointer({ x: -5000, y: 9000 }, CENTRE, VIEWPORT);
    expect(Math.abs(degrees(far.yaw))).toBeCloseTo(6);
    expect(Math.abs(degrees(far.pitch))).toBeCloseTo(4);
    expect(degrees(TILT.maxYaw)).toBeCloseTo(6);
    expect(degrees(TILT.maxPitch)).toBeCloseTo(4);
  });

  it("reaches its limit half a screen away from the centre", () => {
    const edge = tiltFromPointer({ x: CENTRE.x + VIEWPORT.width / 2, y: CENTRE.y }, CENTRE, VIEWPORT);
    expect(edge.yaw).toBeCloseTo(TILT.maxYaw);
  });
});

describe("swayYaw", () => {
  const frame = 1 / SWAY.fps;
  const oneSway = Array.from({ length: 501 }, (_, i) => degrees(swayYaw((i / 500) * SWAY.seconds)));

  it("is one sway, over in under 5 seconds, so it needs no pause control (WCAG 2.2.2)", () => {
    expect(SWAY.seconds).toBeLessThanOrEqual(5);
  });

  it("starts and ends at rest, facing straight on, and stays there", () => {
    expect(swayYaw(0)).toBe(0);
    expect(swayYaw(SWAY.seconds)).toBe(0);
    expect(swayYaw(SWAY.seconds + 10)).toBe(0);
  });

  it("starts and stops slowly, so it never jerks", () => {
    expect(Math.abs(degrees(swayYaw(frame)))).toBeLessThan(0.05);
    expect(Math.abs(degrees(swayYaw(SWAY.seconds - frame)))).toBeLessThan(0.05);
  });

  it("leans about 2° one way, then 2° the other, and never further", () => {
    expect(Math.max(...oneSway)).toBeCloseTo(2, 1);
    expect(Math.min(...oneSway)).toBeCloseTo(-2, 1);
    for (const yaw of oneSway) expect(Math.abs(yaw)).toBeLessThanOrEqual(2 + 1e-9);
  });
});

describe("motionModeFor", () => {
  it("tilts for a desktop mouse, sways on phones and keeps tablets still", () => {
    expect(motionModeFor((query) => query === TILT_QUERY)).toBe("tilt");
    expect(motionModeFor((query) => query === SWAY_QUERY)).toBe("sway");
    expect(motionModeFor(() => false)).toBe("none");
  });
});
