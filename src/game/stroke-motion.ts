import type { StrokeType } from "./contact.ts";
import type { Spin } from "./stroke.ts";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};
const hermite = (u: number, a: number, b: number, da: number, db: number) =>
  (2 * u ** 3 - 3 * u * u + 1) * a +
  (u ** 3 - 2 * u * u + u) * da +
  (-2 * u ** 3 + 3 * u * u) * b +
  (u ** 3 - u * u) * db;
/** Position and velocity are continuous through contact; loading starts from rest. */
function sweep(t: number, peak: number, slope: number) {
  if (t < 0) return -1 + Math.pow(1 + t, slope);
  if (t < peak) return hermite(t / peak, 0, 1, slope * peak, 0);
  return 1 - smooth((t - peak) / (1 - peak));
}
export const STROKE_MOTION = {
  drive: {
    up: 0.045,
    across: 0.22,
    forward: 0.26,
    face: -0.08,
    turn: 0.3,
    peak: 0.3,
    slope: 3.0,
  },
  loop: {
    up: 0.32,
    across: 0.28,
    forward: 0.26,
    face: -0.38,
    turn: 0.46,
    peak: 0.3,
    slope: 3.2,
  },
  chop: {
    up: -0.22,
    across: 0.14,
    forward: 0.19,
    face: 0.48,
    turn: 0.18,
    peak: 0.36,
    slope: 2.7,
  },
  push: {
    up: -0.07,
    across: 0.055,
    forward: 0.12,
    face: 0.4,
    turn: 0.07,
    peak: 0.23,
    slope: 2.6,
  },
  flick: {
    up: 0.18,
    across: 0.08,
    forward: 0.14,
    face: -0.32,
    turn: 0.12,
    peak: 0.24,
    slope: 3.8,
  },
  counterloop: {
    up: 0.38,
    across: 0.34,
    forward: 0.3,
    face: -0.44,
    turn: 0.5,
    peak: 0.27,
    slope: 3.5,
  },
  drop: {
    up: 0.03,
    across: 0.045,
    forward: 0.055,
    face: 0.35,
    turn: 0.045,
    peak: 0.2,
    slope: 2.2,
  },
  lob: {
    up: 0.5,
    across: 0.14,
    forward: 0.18,
    face: 0.22,
    turn: 0.23,
    peak: 0.4,
    slope: 2.5,
  },
  block: {
    up: 0.015,
    across: 0.035,
    forward: 0.055,
    face: -0.12,
    turn: 0.05,
    peak: 0.19,
    slope: 2.2,
  },
  punch: {
    up: 0.025,
    across: 0.07,
    forward: 0.16,
    face: -0.08,
    turn: 0.09,
    peak: 0.22,
    slope: 3.0,
  },
  smash: {
    up: -0.23,
    across: 0.25,
    forward: 0.38,
    face: -0.25,
    turn: 0.48,
    peak: 0.26,
    slope: 3.9,
  },
  serve: {
    up: 0.1,
    across: 0.18,
    forward: 0.18,
    face: -0.18,
    turn: 0.24,
    peak: 0.3,
    slope: 3.0,
  },
} as const;
/** Phase -1 prepares, zero is physical contact, +1 is ready. Meters/radians. */
export function strokeMotion(
  spin: Spin,
  phase: number,
  power = 0.5,
  backhand = false,
  type?: StrokeType,
) {
  const t = clamp(phase, -1, 1);
  const p =
    type === "push"
      ? STROKE_MOTION.push
      : type === "flick"
        ? STROKE_MOTION.flick
        : type === "counterloop"
          ? STROKE_MOTION.counterloop
          : type === "drop"
            ? STROKE_MOTION.drop
            : type === "lob"
              ? STROKE_MOTION.lob
              : type === "block"
                ? STROKE_MOTION.block
                : type === "punch-block"
                  ? STROKE_MOTION.punch
                  : type === "smash"
                    ? STROKE_MOTION.smash
                    : type === "serve"
                      ? STROKE_MOTION.serve
                      : spin === "backspin"
                        ? STROKE_MOTION.chop
                        : spin === "topspin"
                          ? STROKE_MOTION.loop
                          : STROKE_MOTION.drive;
  const travel = sweep(t, p.peak, p.slope),
    energy = 0.75 + clamp(power, 0, 1) * 0.5,
    across = backhand ? 1 : -1;
  // Compact backhand loading; a short forearm-led action replaces a mirrored forehand wind-up.
  const compact = backhand ? 0.76 : 1;
  const bodyScale = backhand ? 0.48 : 1;
  const ready = 1 - smooth((t - 0.55) / 0.45);
  const lead = (offset: number) =>
    sweep(clamp(t + offset, -1, 1), p.peak, p.slope) * ready;
  return {
    x: across * travel * p.across * energy * compact,
    y: travel * p.up * energy * compact,
    z: -travel * p.forward * energy * compact,
    face:
      (type === "serve" && spin === "backspin" ? 0.42 : p.face) *
        (1 - smooth((t - 0.65) / 0.35)) -
      0.1 * smooth((t - 0.65) / 0.35),
    twist:
      across *
      travel *
      (spin === "topspin" ? 0.34 : spin === "backspin" ? 0.12 : 0.24),
    hipTurn: across * lead(0.12) * p.turn * 0.62 * energy * bodyScale,
    shoulderTurn: across * lead(0.045) * p.turn * energy * bodyScale,
    weight: lead(0.1) * p.turn * energy,
    load: Math.max(0, -travel) * compact,
    activity: Math.sin(Math.PI * clamp((t + 1) / 2, 0, 1)),
    plant: Math.exp(-(((t + 0.015) / 0.18) ** 2)),
  };
}
