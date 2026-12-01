import { FOOTWORK_CONFIG } from "./balance.ts";
import type { V3 } from "./ball-physics.ts";
import type { Stroke } from "./stroke.ts";
export type StrokeType =
  | "forehand-drive"
  | "backhand-drive"
  | "topspin-loop"
  | "block"
  | "chop"
  | "smash"
  | "serve"
  | "drop"
  | "lob"
  | "punch-block"
  | "push"
  | "flick"
  | "counterloop";
export function selectStroke(
  shot: Stroke,
  relativeX: number,
  height: number,
  serve = false,
): StrokeType {
  if (serve) return "serve";
  if (shot.variation)
    return shot.variation === "topspin" ? "topspin-loop" : shot.variation;
  if (shot.recipe && shot.recipe !== "topspin") return shot.recipe;
  if (shot.kind === "defensive") return shot.power > 0.62 ? "chop" : "block";
  if (shot.power >= 0.84 && height > 1.35) return "smash";
  if (shot.spin === "backspin") return "chop";
  if (shot.spin === "topspin") return "topspin-loop";
  return relativeX < -0.1 ? "backhand-drive" : "forehand-drive";
}
/** A small body lean plus real arm/paddle reach. Both athletes use this envelope. */
export function reachSolution(
  ball: V3,
  body: { x: number; z: number },
  side: 0 | 1,
) {
  const facing = side === 0 ? 1 : -1;
  const shoulder = { x: body.x + facing * 0.205, y: 1.195, z: body.z };
  const wrist = { x: ball.x, y: ball.y - 0.2, z: ball.z };
  const dx = wrist.x - shoulder.x,
    dz = wrist.z - shoulder.z;
  const horizontal = Math.hypot(dx, dz);
  const lean = Math.min(
    FOOTWORK_CONFIG.leanDistance,
    Math.max(0, horizontal - 0.48),
  );
  const shift = {
    x: horizontal ? (dx / horizontal) * lean : 0,
    y: 0,
    z: horizontal ? (dz / horizontal) * lean : 0,
  };
  const distance = Math.hypot(dx - shift.x, wrist.y - shoulder.y, dz - shift.z);
  return {
    reachable:
      ball.y >= 0.77 &&
      ball.y <= 1.95 &&
      distance <= FOOTWORK_CONFIG.armContactTolerance,
    shift,
    distance,
    backhand: (ball.x - body.x) * facing < -0.1,
  };
}
/** Relative swept ball/paddle spheres; the segment cannot tunnel through a moving bat. */
export function sweptPaddleContact(
  ballA: V3,
  ballB: V3,
  paddleA: V3,
  paddleB: V3,
  radius = 0.13,
) {
  const a = {
    x: ballA.x - paddleA.x,
    y: ballA.y - paddleA.y,
    z: ballA.z - paddleA.z,
  };
  const d = {
    x: ballB.x - paddleB.x - a.x,
    y: ballB.y - paddleB.y - a.y,
    z: ballB.z - paddleB.z - a.z,
  };
  const denominator = d.x * d.x + d.y * d.y + d.z * d.z;
  const t = denominator
    ? Math.max(
        0,
        Math.min(1, -(a.x * d.x + a.y * d.y + a.z * d.z) / denominator),
      )
    : 0;
  const distance = Math.hypot(a.x + d.x * t, a.y + d.y * t, a.z + d.z * t);
  return { hit: distance <= radius, distance, t };
}
