import type { StrokeType } from "./contact.ts";
import type { Spin } from "./stroke.ts";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};
/** Phase -1 loads, zero is ball contact, +1 is recovery. Units are meters/radians. */
export function strokeMotion(
  spin: Spin,
  phase: number,
  power = 0.5,
  backhand = false,
  type?: StrokeType,
) {
  const t = clamp(phase, -1, 1),
    recovery = 1 - smooth((t - 0.48) / 0.52);
  const acceleration = type === "smash" ? 3.4 : type === "block" ? 1.25 : 2.1;
  const travel =
    (t < 0 ? -(1 - Math.pow(1 + t, acceleration)) : 1 - Math.exp(-t * 7.5)) *
    recovery;
  const energy = 0.75 + clamp(power, 0, 1) * 0.5;
  const across = backhand ? 1 : -1;
  const profile =
    type === "push"
      ? { up: -0.07, across: 0.055, forward: 0.12, face: 0.4 }
      : type === "flick"
        ? { up: 0.18, across: 0.08, forward: 0.14, face: -0.32 }
        : type === "counterloop"
          ? { up: 0.38, across: 0.34, forward: 0.3, face: -0.44 }
          : type === "drop"
            ? { up: 0.03, across: 0.09, forward: 0.12, face: 0.35 }
            : type === "lob"
              ? { up: 0.5, across: 0.14, forward: 0.18, face: 0.22 }
              : type === "punch-block"
                ? { up: 0.025, across: 0.09, forward: 0.2, face: -0.08 }
                : type === "block"
                  ? { up: 0.015, across: 0.07, forward: 0.1, face: 0.15 }
                  : type === "smash"
                    ? { up: -0.23, across: 0.25, forward: 0.38, face: -0.25 }
                    : type === "serve"
                      ? {
                          up: 0.1,
                          across: 0.18,
                          forward: 0.18,
                          face: spin === "backspin" ? 0.42 : -0.18,
                        }
                      : null;
  return {
    x:
      across *
      travel *
      (profile?.across ??
        (spin === "backspin" ? 0.14 : spin === "topspin" ? 0.28 : 0.22)) *
      energy,
    y:
      travel *
      (profile?.up ??
        (spin === "topspin" ? 0.32 : spin === "backspin" ? -0.22 : 0.045)) *
      energy,
    z:
      -travel *
      (profile?.forward ?? (spin === "backspin" ? 0.19 : 0.26)) *
      energy,
    face:
      (profile?.face ??
        (spin === "topspin" ? -0.38 : spin === "backspin" ? 0.48 : -0.08)) *
        (1 - smooth((t - 0.65) / 0.35)) -
      0.1 * smooth((t - 0.65) / 0.35),
    twist:
      across *
      travel *
      (spin === "topspin" ? 0.34 : spin === "backspin" ? 0.12 : 0.24),
    load: Math.max(0, -travel),
    activity: Math.sin(Math.PI * clamp((t + 1) / 2, 0, 1)),
  };
}
