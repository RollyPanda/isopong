/** Translate high-resolution DOM event time to the fixed simulation clock, between rendered frames. */
export function inputSimulationTime(
  simulation: number,
  wall: number,
  eventTime: number,
  rate: number,
) {
  if (!Number.isFinite(eventTime) || Math.abs(eventTime - wall) > 1000)
    return simulation;
  return (
    simulation +
    Math.max(-0.1, Math.min(0.1, (eventTime - wall) / 1000)) * Math.max(0, rate)
  );
}
export function approachRadius(releaseIn: number, inner = 19, lead = 0.72) {
  return Math.max(inner * 0.5, inner + (releaseIn / lead) * 58);
}
