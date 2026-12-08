/** Resolution changes only affect rendering; the fixed-step simulation is untouched. */
export class RenderBudget {
  ratio: number;
  private cap: number;
  private elapsed = 0;
  private frames = 0;
  private slow = 0;
  private stable = 0;
  private warmup = 2;
  constructor(cap: number) {
    this.cap = this.ratio = cap;
  }
  setCap(cap: number) {
    this.cap = this.ratio = cap;
    this.elapsed = this.frames = this.slow = this.stable = 0;
    this.warmup = 2;
  }
  sample(seconds: number): number | null {
    // Ignore tab suspension and startup shader compilation.
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 0.15)
      return null;
    if (this.warmup > 0) {
      this.warmup -= seconds;
      return null;
    }
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < 1) return null;
    const average = this.elapsed / this.frames;
    this.elapsed = this.frames = 0;
    this.slow = average > 0.022 ? this.slow + 1 : 0;
    this.stable = average < 0.018 ? this.stable + 1 : 0;
    const next =
      this.slow >= 2
        ? Math.max(Math.min(0.8, this.cap), this.ratio - 0.15)
        : this.stable >= 8
          ? Math.min(this.cap, this.ratio + 0.05)
          : this.ratio;
    if (Math.abs(next - this.ratio) < 0.001) return null;
    this.slow = this.stable = 0;
    return (this.ratio = next);
  }
}
