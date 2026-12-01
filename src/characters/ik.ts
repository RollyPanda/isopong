export interface Point {
  x: number;
  y: number;
  z: number;
}
/** Two-bone analytic IK. Targets beyond the arm are clamped, never scaled. */
export function solveArm(
  shoulder: Point,
  target: Point,
  bendHint: Point,
  upper = 0.325,
  lower = 0.3,
) {
  const delta = {
    x: target.x - shoulder.x,
    y: target.y - shoulder.y,
    z: target.z - shoulder.z,
  };
  const raw = Math.hypot(delta.x, delta.y, delta.z),
    distance = Math.max(
      Math.abs(upper - lower) + 0.001,
      Math.min(upper + lower - 0.001, raw),
    );
  const d =
    raw > 1e-8
      ? { x: delta.x / raw, y: delta.y / raw, z: delta.z / raw }
      : { x: 0, y: -1, z: 0 };
  const hint = {
    x: bendHint.x - shoulder.x,
    y: bendHint.y - shoulder.y,
    z: bendHint.z - shoulder.z,
  };
  let dot = hint.x * d.x + hint.y * d.y + hint.z * d.z;
  let bend = {
    x: hint.x - dot * d.x,
    y: hint.y - dot * d.y,
    z: hint.z - dot * d.z,
  };
  let length = Math.hypot(bend.x, bend.y, bend.z);
  if (length < 1e-8) {
    const axis =
      Math.abs(d.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };
    dot = axis.x * d.x + axis.z * d.z;
    bend = { x: axis.x - dot * d.x, y: -dot * d.y, z: axis.z - dot * d.z };
    length = Math.hypot(bend.x, bend.y, bend.z);
  }
  const along =
      (upper * upper - lower * lower + distance * distance) / (2 * distance),
    height = Math.sqrt(Math.max(0, upper * upper - along * along));
  const wrist = {
    x: shoulder.x + d.x * distance,
    y: shoulder.y + d.y * distance,
    z: shoulder.z + d.z * distance,
  };
  const elbow = {
    x: shoulder.x + d.x * along + (bend.x / length) * height,
    y: shoulder.y + d.y * along + (bend.y / length) * height,
    z: shoulder.z + d.z * along + (bend.z / length) * height,
  };
  return { elbow, wrist, reachError: Math.max(0, raw - distance) };
}
