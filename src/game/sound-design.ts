import type { MatchEvent } from "./match.ts";
const TAU = Math.PI * 2;
const cleanNotes = [523.25, 659.25, 783.99, 1046.5];
export function cleanNoteIndex(event: MatchEvent) {
  if (event.kind !== "paddle" || event.side !== 0 || !event.cleanRun) return -1;
  return Math.min(cleanNotes.length - 1, event.cleanRun - 1);
}
/** Layered physical impacts, rendered to PCM once and cached by the audio player. */
export function synthesizeSound(
  event: MatchEvent,
  sampleRate = 48000,
): Float32Array {
  const kind = event.kind,
    p = Math.max(0, Math.min(1, event.power ?? 0.5)),
    q = Math.max(0, Math.min(1, event.quality ?? 0.75));
  const duration =
    kind === "match"
      ? 0.7
      : kind === "game"
        ? 0.48
        : kind === "point"
          ? 0.34
          : kind === "let"
            ? 0.23
            : kind === "net"
              ? 0.13
              : kind === "whiff"
                ? 0.09
                : 0.12;
  const note = cleanNoteIndex(event);
  const resonance = note >= 0 ? cleanNotes[note] : 0;
  const win = event.side === 0;
  const notes =
    kind === "match"
      ? win
        ? [523.25, 659.25, 783.99, 1046.5]
        : [523.25, 392, 329.63, 261.63]
      : kind === "game"
        ? win
          ? [523.25, 659.25, 783.99]
          : [440, 349.23, 293.66]
        : win
          ? [659.25, 987.77]
          : [329.63, 293.66];
  const out = new Float32Array(Math.ceil(sampleRate * duration));
  let seed = 341 + kind.charCodeAt(0) * 71 + (event.side ?? 0) * 97,
    low = 0,
    slow = 0;
  const alpha = 1 - Math.exp((-TAU * 2600) / sampleRate),
    slowAlpha = 1 - Math.exp((-TAU * 380) / sampleRate);
  const tone = (t: number, hz: number, decay: number) =>
    t < 0
      ? 0
      : Math.sin(TAU * hz * t) *
        Math.exp(-t * decay) *
        (1 - Math.exp(-t * 1100));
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
      const type = event.strokeType;
      const pitch =
        (event.side === 1 ? 1.09 : 1) *
        (type === "smash"
          ? 0.82
          : type === "drop"
            ? 1.22
            : type === "block" || type === "punch-block"
              ? 1.12
              : 1);
      const strength =
        (0.38 + 0.62 * Math.sqrt(p)) *
        (type === "drop" ? 0.65 : type === "smash" ? 1.12 : 1);
      const woody =
        tone(t, 620 * pitch, 65) * 0.38 +
        tone(t, 1190 * pitch, 90) * 0.26 +
        tone(t, 1930 * pitch, 125) * 0.12;
      const snap =
        bright * 0.31 * Math.exp(-t * 650) * (1 - Math.exp(-t * 7000));
      // A short falling mode gives the blade weight on fast, committed shots.
      const rubber =
        tone(t, 245 - 90 * Math.min(1, t * 30), 65) *
        (0.09 + p * (type === "smash" ? 0.29 : 0.15));
      const friction =
        type === "chop" || type === "push"
          ? 0.2
          : type === "topspin-loop" || type === "counterloop"
            ? 0.15
            : event.spin === "backspin"
              ? 0.16
              : event.spin === "topspin"
                ? 0.105
                : 0.035;
      const chime = resonance
        ? tone(t - 0.009, resonance, 32) * (event.perfectReturn ? 0.16 : 0.07) +
          tone(t - 0.017, resonance * 2, 46) *
            (event.perfectReturn ? 0.065 : 0.018)
        : 0;
      v =
        strength *
          (woody +
            snap * (0.55 + 0.65 * q) +
            rubber +
            brush *
              friction *
              Math.exp(-t * (event.spin === "backspin" ? 42 : 80))) +
        chime;
    } else if (kind === "focus") {
      v =
        (tone(t, 520 + t * 900, 35) * 0.13 + brush * 0.04 * Math.exp(-t * 45)) *
        (1 - Math.exp(-t * 500));
    } else if (kind === "bounce") {
      const energy = Math.max(0.35, Math.min(1, (event.speed ?? 4) / 7));
      v =
        (tone(t, 470, 85) * 0.37 +
          tone(t, 920, 140) * 0.19 +
          tone(t, 1510, 180) * 0.065 +
          bright * 0.19 * Math.exp(-t * 950)) *
        energy;
    } else if (kind === "net") {
      v =
        (slow * 0.55 + brush * 0.14) *
        Math.exp(-t * 32) *
        (1 - Math.exp(-t * 2200)) *
        (0.6 + 0.4 * Math.cos(TAU * 72 * t));
    } else if (kind === "whiff") {
      v =
        brush * 0.085 * Math.sin((Math.PI * t) / duration) * Math.exp(-t * 20);
    } else if (kind === "let") {
      v = tone(t, 390, 65) * 0.15 + tone(t - 0.075, 470, 70) * 0.13;
    } else {
      for (let n = 0; n < notes.length; n++) {
        const at = t - n * 0.085,
          f = notes[n];
        v +=
          tone(at, f, 15) * 0.13 +
          tone(at, f * 2.007, 28) * 0.035 +
          tone(at, f * 3.98, 42) * 0.012;
      }
    }
    const end = Math.min(1, (duration - t) / 0.012);
    out[i] = Math.tanh(v * 0.95) * Math.max(0, end);
  }
  return out;
}
