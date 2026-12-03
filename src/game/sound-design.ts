import type { MatchEvent } from "./match.ts";
const TAU = Math.PI * 2;
/** Dry acoustic contacts only. Scoring and Focus use the HUD, never musical cues. */
export function synthesizeSound(
  event: MatchEvent,
  sampleRate = 48000,
): Float32Array {
  const kind = event.kind;
  if (!["paddle", "bounce", "net", "whiff"].includes(kind))
    return new Float32Array(1);
  const duration = kind === "net" ? 0.14 : kind === "whiff" ? 0.09 : 0.095;
  const out = new Float32Array(Math.ceil(sampleRate * duration));
  const power = Math.max(0, Math.min(1, event.power ?? 0.5));
  const speed = Math.max(0, Math.min(1, (event.speed ?? 4) / 12));
  const strength =
    kind === "paddle"
      ? 0.28 + 0.45 * Math.sqrt(power) + 0.18 * Math.sqrt(speed)
      : 0.22 + 0.65 * Math.sqrt(speed);
  // Small non-harmonic blade/ball modes decay quickly, rather than ringing like notes.
  const tone = (t: number, hz: number, decay: number) =>
    Math.sin(TAU * hz * t) * Math.exp(-t * decay) * (1 - Math.exp(-t * 4500));
  let seed = 341 + kind.charCodeAt(0) * 71 + (event.side ?? 0) * 97;
  let low = 0,
    slow = 0;
  const alpha = 1 - Math.exp((-TAU * 3100) / sampleRate);
  const slowAlpha = 1 - Math.exp((-TAU * 420) / sampleRate);
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += (noise - low) * alpha;
    slow += (noise - slow) * slowAlpha;
    const bright = noise - low,
      brush = low - slow;
    let v = 0;
    if (kind === "paddle") {
      const cut =
        event.spin === "backspin" ||
        event.strokeType === "chop" ||
        event.strokeType === "push";
      const friction = cut ? 0.16 : event.spin === "topspin" ? 0.11 : 0.035;
      const blade =
        tone(t, 690, 170) * 0.42 +
        tone(t, 1347, 230) * 0.22 +
        tone(t, 2243, 310) * 0.09;
      const rubber = tone(t, 284, 140) * (0.08 + power * 0.1);
      const tick =
        bright * 0.3 * Math.exp(-t * 1000) * (1 - Math.exp(-t * 9000));
      v =
        strength *
        (blade + rubber + tick + brush * friction * Math.exp(-t * 150));
    } else if (kind === "bounce") {
      // Hollow plastic ball against a harder, lower-resonance tabletop.
      v =
        strength *
        (tone(t, 458, 125) * 0.4 +
          tone(t, 1031, 220) * 0.18 +
          tone(t, 1879, 320) * 0.065 +
          bright * 0.16 * Math.exp(-t * 1100));
    } else if (kind === "net") {
      v =
        strength *
        (slow * 0.42 + brush * 0.11) *
        Math.exp(-t * 48) *
        (1 - Math.exp(-t * 1800));
    } else {
      v =
        brush * 0.035 * Math.sin((Math.PI * t) / duration) * Math.exp(-t * 35);
    }
    out[i] = Math.tanh(v) * Math.min(1, (duration - t) / 0.008);
  }
  return out;
}
