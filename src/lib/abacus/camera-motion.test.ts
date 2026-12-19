import { describe, expect, it } from "vitest";
import {
  FACING,
  motionModeFor,
  nextTurn,
  SWAY,
  SWAY_QUERY,
  swayYaw,
  TILT,
  TILT_QUERY,
  tiltFromPointer,
  type TurnInput,
} from "./camera-motion";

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

describe("nextTurn", () => {
  const FRAME = 1 / 60;
  const TILTED = { yaw: TILT.maxYaw, pitch: TILT.maxPitch };
  const base: TurnInput = {
    mode: "tilt",
    turn: FACING,
    settling: false,
    goal: FACING,
    neutral: false,
    swaySeconds: 0,
    delta: FRAME,
  };

  /** Frames until the turn stops settling, at most `limit`. */
  function settleIntoSway(input: TurnInput, limit = 600) {
    const frames = [];
    let { turn, settling } = input;
    for (let frame = 0; frame < limit && settling; frame += 1) {
      const next = nextTurn({ ...input, turn, settling });
      frames.push(next);
      ({ turn, settling } = next);
    }
    return frames;
  }

  it("eases a tilted abacus back to facing straight on before it sways, leaving no pitch or yaw behind", () => {
    const frames = settleIntoSway({ ...base, mode: "sway", turn: TILTED, settling: true, swaySeconds: SWAY.seconds / 4 });

    const last = frames.at(-1)!;
    expect(last.settling).toBe(false);
    expect(last.turn).toEqual(FACING);
    expect(last.moving).toBe(true);
    // Eased, never snapped: each frame moves a little, always toward straight on.
    let previous = TILTED;
    for (const { turn } of frames) {
      expect(Math.abs(turn.pitch)).toBeLessThanOrEqual(Math.abs(previous.pitch));
      expect(Math.abs(turn.yaw)).toBeLessThanOrEqual(Math.abs(previous.yaw));
      expect(Math.abs(turn.pitch - previous.pitch)).toBeLessThan(TILT.maxPitch / 5);
      previous = turn;
    }
    // The sway waits: while settling, the turn never jumps to the sway's lean.
    expect(frames[0].turn.yaw).not.toBeCloseTo(swayYaw(SWAY.seconds / 4));
  });

  it("follows the sway exactly once it faces straight on, with no pitch", () => {
    const seconds = SWAY.seconds / 4;
    const frame = nextTurn({ ...base, mode: "sway", turn: FACING, swaySeconds: seconds });

    expect(frame.turn).toEqual({ yaw: swayYaw(seconds), pitch: 0 });
    expect(frame.settling).toBe(false);
  });

  it("eases a tilt from wherever a sway left it, and keeps drawing until it gets there", () => {
    const goal = { yaw: -TILT.maxYaw, pitch: TILT.maxPitch / 2 };
    const swayed = { yaw: swayYaw(SWAY.seconds / 4), pitch: 0 };

    const frame = nextTurn({ ...base, turn: swayed, goal });

    expect(frame.moving).toBe(true);
    expect(frame.turn.yaw).toBeLessThan(swayed.yaw);
    expect(frame.turn.yaw).toBeGreaterThan(goal.yaw);
    expect(frame.turn.pitch).toBeGreaterThan(0);
    expect(frame.turn.pitch).toBeLessThan(goal.pitch);
  });

  it("faces straight on while a rod has keyboard focus, and stops drawing once there", () => {
    let input: TurnInput = { ...base, turn: TILTED, goal: TILTED, neutral: true };
    let frame = nextTurn(input);
    for (let count = 0; count < 600 && frame.moving; count += 1) {
      input = { ...input, turn: frame.turn };
      frame = nextTurn(input);
    }

    expect(frame.moving).toBe(false);
    expect(Math.abs(frame.turn.yaw)).toBeLessThan(1e-3);
    expect(Math.abs(frame.turn.pitch)).toBeLessThan(1e-3);
  });
});

describe("motionModeFor", () => {
  it("tilts for a desktop mouse, sways on phones and keeps tablets still", () => {
    expect(motionModeFor((query) => query === TILT_QUERY)).toBe("tilt");
    expect(motionModeFor((query) => query === SWAY_QUERY)).toBe("sway");
    expect(motionModeFor(() => false)).toBe("none");
  });
});
