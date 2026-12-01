/** Presentation geometry only; green endpoints use the existing PERFECT tolerance. */
export const CURVED_METER_CONFIG = {
  height: 200,
  optimum: 0.86,
  gain: 4.5,
  softening: 0.26,
  lead: 0.72,
  releaseHold: 0.26,
  expansionRate: 28,
  sideOffsetX: 64,
  sideOffsetY: -6,
} as const;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function curvedTimingProgress(error: number) {
  if (!Number.isFinite(error)) return error > 0 ? 1.2 : 0;
  return (
    CURVED_METER_CONFIG.optimum +
    (CURVED_METER_CONFIG.gain * error) /
      (1 + Math.abs(error) / CURVED_METER_CONFIG.softening)
  );
}
export function curvedTimingGeometry(
  releaseIn: number,
  perfectTolerance: number,
  reachable: boolean,
) {
  const progress = curvedTimingProgress(-releaseIn);
  return {
    progress,
    fill: clamp(progress, 0, 1),
    marker: clamp(progress, 0, 1.2),
    greenStart: clamp(curvedTimingProgress(-perfectTolerance), 0, 1),
    greenEnd: clamp(curvedTimingProgress(perfectTolerance), 0, 1),
    showGreen: reachable && Number.isFinite(releaseIn),
    inside: reachable && Math.abs(releaseIn) <= perfectTolerance,
  };
}
export function curvePoint(t: number) {
  const u = 1 - t;
  const x = 3 * u * u * t * -55 + 3 * u * t * t * -22 + t * t * t * 45;
  const y = 3 * u * u * t * -80 + 3 * u * t * t * -155 + t * t * t * -200;
  const dx = 3 * u * u * -55 + 6 * u * t * 33 + 3 * t * t * 67;
  const dy = 3 * u * u * -80 + 6 * u * t * -75 + 3 * t * t * -45;
  const length = Math.hypot(dx, dy);
  return {
    x,
    y,
    nx: -dy / length,
    ny: dx / length,
    width: 1.4 + 15 * Math.pow(clamp(t, 0, 1), 0.8),
  };
}
/** Tapered ribbon, thin at the aim root and broad at the rounded upper cap. */
export function curvedRibbon(from = 0, to = 1) {
  const a = clamp(from, 0, 1),
    b = clamp(to, 0, 1);
  if (b <= a) return "";
  const left: string[] = [],
    right: string[] = [];
  for (let i = 0; i <= 32; i++) {
    const p = curvePoint(a + ((b - a) * i) / 32);
    left.push(
      `${(p.x + p.nx * p.width).toFixed(2)} ${(p.y + p.ny * p.width).toFixed(2)}`,
    );
    right.unshift(
      `${(p.x - p.nx * p.width).toFixed(2)} ${(p.y - p.ny * p.width).toFixed(2)}`,
    );
  }
  const end = curvePoint(b);
  const cap =
    b === 1
      ? `Q${(end.x + end.ny * end.width * 1.35).toFixed(2)} ${(end.y - end.nx * end.width * 1.35).toFixed(2)} ${right.shift()}`
      : `L${right.shift()}`;
  return `M${left.join("L")}${cap}L${right.join("L")}Z`;
}
export function curvedMarker(t: number) {
  const p = curvePoint(Math.min(t, 1));
  const extension = Math.max(0, t - 1) * 220;
  const x = p.x + p.ny * extension,
    y = p.y - p.nx * extension;
  const w = p.width + 5;
  return `M${x - p.nx * w} ${y - p.ny * w}L${x + p.nx * w} ${y + p.ny * w}`;
}
