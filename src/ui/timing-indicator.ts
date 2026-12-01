/** Presentation only. These values never enter contact grading or simulation. */
export type TimingIndicatorMode = "ball" | "contact" | "fixed";
export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}
export function timingIndicatorScale(height: number, size: number) {
  return (
    Math.max(0.55, Math.min(1.5, height / 1080)) *
    Math.max(0.5, Math.min(2, size))
  );
}
export function timingIndicatorAnchor(
  mode: TimingIndicatorMode,
  ball: ScreenPoint,
  contact: ScreenPoint | null,
  width: number,
  height: number,
): ScreenPoint {
  if (mode === "fixed") return { x: width / 2, y: height / 2, visible: true };
  if (mode === "contact") return contact ?? { x: 0, y: 0, visible: false };
  return ball;
}
/** Linear screen-space approach, crossing the hit radius at the existing release deadline. */
export function readableApproachRadius(originalRadius: number) {
  return 45 + (originalRadius - 19) * (90 / 58);
}

/** Keep the full contact cue above the command strip; a leader preserves its exact projected anchor. */
export function visibleContactIndicator(
  point: ScreenPoint,
  width: number,
  height: number,
  scale: number,
): ScreenPoint {
  const margin = 144 * scale + 8;
  const minX = Math.min(width / 2, margin);
  const minY = Math.min(height / 2, 86 + margin);
  const maxY = Math.max(minY, height - 104 - margin);
  return {
    x: Math.max(minX, Math.min(width - minX, point.x)),
    y: Math.max(minY, Math.min(maxY, point.y)),
    visible: point.visible,
  };
}
