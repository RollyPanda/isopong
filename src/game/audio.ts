import type { MatchEvent } from "./match";
import { synthesizeSound } from "./sound-design";
/** Cached layered impacts, stereo position, and a short court room response. */
export class GameAudio {
  private silent = false;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private dry: GainNode | null = null;
  private room: ConvolverNode | null = null;
  private cache = new Map<string, AudioBuffer>();
  private voice = 0;
  private filter: BiquadFilterNode | null = null;
  get muted() {
    return this.silent;
  }
  set muted(value: boolean) {
    this.silent = value;
    if (this.context && this.master)
      this.master.gain.setTargetAtTime(
        value ? 0 : 0.78,
        this.context.currentTime,
        0.012,
      );
  }
  unlock() {
    try {
      if (!this.context) {
        const ctx = (this.context = new AudioContext({
          latencyHint: "interactive",
        }));
        this.master = ctx.createGain();
        this.master.gain.value = this.silent ? 0 : 0.78;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 12;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.002;
        compressor.release.value = 0.09;
        this.filter = ctx.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = 18000;
        this.filter.Q.value = 0.45;
        this.master.connect(this.filter);
        this.filter.connect(compressor);
        compressor.connect(ctx.destination);
        this.dry = ctx.createGain();
        this.dry.connect(this.master);
        this.room = ctx.createConvolver();
        const response = ctx.createBuffer(
          2,
          Math.ceil(ctx.sampleRate * 0.18),
          ctx.sampleRate,
        );
        let seed = 8127;
        for (let c = 0; c < 2; c++) {
          const data = response.getChannelData(c);
          let filtered = 0;
          for (let i = 0; i < data.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            filtered += (seed / 2147483648 - 1 - filtered) * 0.16;
            const t = i / ctx.sampleRate;
            data[i] = filtered * Math.exp(-t * 35) * 0.18;
          }
        }
        this.room.buffer = response;
        const wet = ctx.createGain();
        wet.gain.value = 0.105;
        this.room.connect(wet);
        wet.connect(this.master);
      }
      void this.context.resume().catch(() => {});
    } catch {
      /* The visual game works when browser audio is unavailable. */
    }
  }
  setFocus(amount: number) {
    if (this.context && this.filter)
      this.filter.frequency.setTargetAtTime(
        18000 - 15000 * Math.max(0, Math.min(1, amount)),
        this.context.currentTime,
        0.06,
      );
  }
  playEvents(events: MatchEvent[]) {
    const match = events.some((e) => e.kind === "match"),
      game = events.some((e) => e.kind === "game");
    for (const event of events) {
      if (
        (event.kind === "point" && (match || game)) ||
        (event.kind === "game" && match)
      )
        continue;
      this.play(event);
    }
  }
  play(event: MatchEvent) {
    const ctx = this.context;
    if (!["paddle", "bounce", "net", "whiff"].includes(event.kind)) return;
    if (
      this.silent ||
      !ctx ||
      ctx.state !== "running" ||
      !this.dry ||
      !this.room
    )
      return;
    const rounded = {
      ...event,
      power: Math.round((event.power ?? 0.5) * 10) / 10,
      speed: Math.round((event.speed ?? 4) / 2) * 2,
    };
    const key = [
      event.kind,
      event.side,
      event.spin,
      event.strokeType,
      rounded.power,
      Math.round((event.speed ?? 4) / 2),
    ].join(":");
    let buffer = this.cache.get(key);
    if (!buffer) {
      const samples = synthesizeSound(rounded, ctx.sampleRate);
      buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.getChannelData(0).set(samples);
      this.cache.set(key, buffer);
      if (this.cache.size > 96)
        this.cache.delete(this.cache.keys().next().value!);
    }
    const source = ctx.createBufferSource(),
      pan = ctx.createStereoPanner(),
      gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1 + Math.sin(++this.voice * 2.41) * 0.016;
    pan.pan.value = Math.max(-0.6, Math.min(0.6, event.position.x * 0.35));
    // Event coordinates are seat-local in multiplayer; far contacts recede naturally.
    const distance = Math.hypot(event.position.x, event.position.z - 1.9);
    gain.gain.value = 1 / (1 + distance * 0.16);
    source.connect(gain);
    gain.connect(pan);
    pan.connect(this.dry);
    pan.connect(this.room);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    source.start();
  }
}
