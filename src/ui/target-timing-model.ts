/** Display mapping only: every mode reads the same release countdown and contextual tolerance. */
export const TARGET_TIMING_CONFIG = {
  diameter: 120,
  opacity: 0.95,
  offsetX: 0,
  offsetY: 0,
  degreesPerSecond: 320,
  releaseHold: 0.45,
  feedbackDuration: 0.85,
  previewInterval: 0.08,
} as const;
export type TimingUIStyle = "curved" | "integrated" | "adjacent" | "circles";
export function targetTimingGeometry(
  releaseIn: number,
  goodTolerance: number,
  reachable: boolean,
  speed = TARGET_TIMING_CONFIG.degreesPerSecond,
) {
  const halfWindow = Math.max(0, goodTolerance) * speed;
  return {
    angle: -90 - releaseIn * speed,
    zoneStart: -90 - halfWindow,
    zoneEnd: -90 + halfWindow,
    zoneDegrees: halfWindow * 2,
    showGreen: reachable && Number.isFinite(releaseIn),
    inside: reachable && Math.abs(releaseIn) <= goodTolerance,
    meterPosition: Math.max(0, Math.min(1, 0.5 - releaseIn / 1.44)),
    meterHalfWindow: goodTolerance / 1.44,
  };
}
export function ringArc(start: number, end: number, radius = 50, center = 70) {
  const point = (a: number) => [
    center + radius * Math.cos((a * Math.PI) / 180),
    center + radius * Math.sin((a * Math.PI) / 180),
  ];
  const a = point(start),
    b = point(end);
  return `M${a[0]} ${a[1]} A${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${b[0]} ${b[1]}`;
}
