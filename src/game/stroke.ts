import { SHOT_TUNING } from "./balance.ts";
import type { ContactAssessment } from "./contact-evaluation.ts";
import type { ShotVariation } from "./balance.ts";
import type { ShotRecipe } from "./balance.ts";
export type Spin = "topspin" | "flat" | "backspin";
export type StrokeSource =
  "mouse" | "right" | "space" | Exclude<ShotRecipe, "topspin">;
export const shotSource = (recipe: ShotRecipe): StrokeSource =>
  recipe === "topspin" ? "space" : recipe;
export interface Aim {
  yaw: number;
  pitch: number;
  x: number;
  brush?: number;
}
export interface Stroke {
  id: number;
  releasedAt: number;
  power: number;
  spin: Spin;
  overcharge: number;
  aim: Aim;
  recipe?: ShotRecipe;
  variation?: ShotVariation;
  charge?: number;
  preparedFor?: number;
  assessment?: ContactAssessment;
  timingQuality?: number;
  timingError?: number;
  releaseWindow?: { good: number; perfect: number; miss: number };
  targetBias?: { x: number; depth: number };
  residualSpin?: number;
  focusId?: number;
  directionalSpin?: boolean;
  spinMultiplier?: number;
  kind?: "quick" | "power" | "defensive";
  startup?: number;
  recovery?: number;
  sideSpin?: number;
  positioning?: number;
  incomingSpeed?: number;
  incomingVelocity?: { x: number; y: number; z: number };
  paddleVelocity?: { x: number; y: number; z: number };
  paddleAngle?: number;
}
export const WINDUP = 0.055;
export const CHARGE_TIME = 0.7;
export const TIMING_WINDOW = 0.145;
export const PERFECT_WINDOW = 0.03;
export const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export function timingQuality(error: number) {
  return clamp(
    1 -
      Math.max(0, Math.abs(error) - PERFECT_WINDOW) /
        (TIMING_WINDOW - PERFECT_WINDOW),
    0,
    1,
  );
}
export function timingLabel(error: number) {
  if (Math.abs(error) <= PERFECT_WINDOW) return "PERFECT";
  if (Math.abs(error) <= 0.075)
    return error < 0 ? "GOOD · EARLY" : "GOOD · LATE";
  return error < 0 ? "EARLY" : "LATE";
}
/** Charge advances in simulation time, so pausing cannot charge a shot. No auto-repeat. */
export class StrokeControl {
  selected: Spin = "topspin";
  selection: ShotRecipe = "topspin";
  recipe: ShotRecipe = "topspin";
  charging = false;
  beganAt = 0;
  source: StrokeSource | null = null;
  shot: Stroke | null = null;
  private id = 0;
  getSpin(): Spin {
    const recipe = this.charging ? this.recipe : this.selection;
    return this.source === "right" || recipe === "chop" || recipe === "drop"
      ? "backspin"
      : recipe === "topspin"
        ? this.selected
        : "flat";
  }
  chargeLevel(now: number) {
    return this.charging ? clamp((now - this.beganAt) / CHARGE_TIME, 0, 1) : 0;
  }
  startupAt(now: number) {
    const recipe = this.charging ? this.recipe : this.selection;
    return SHOT_TUNING[recipe].startup * (1 - this.chargeLevel(now) * 0.16);
  }
  power(now: number) {
    const recipe = this.charging ? this.recipe : this.selection,
      t = SHOT_TUNING[recipe];
    return t.basePower + t.chargeGain * this.chargeLevel(now);
  }
  overcharge(now: number) {
    return this.charging ? clamp((now - this.beganAt - 0.85) / 0.8, 0, 1) : 0;
  }
  begin(now: number, source: StrokeSource) {
    if (this.charging) return;
    this.charging = true;
    this.beganAt = now;
    this.source = source;
  }
  release(now: number, source: StrokeSource, aim: Aim) {
    if (!this.charging || this.source !== source) return null;
    const recipe = source === "right" ? "chop" : this.recipe,
      t = SHOT_TUNING[recipe],
      charge = this.chargeLevel(now),
      held = Math.max(0, now - this.beganAt);
    const shot: Stroke = {
      id: ++this.id,
      releasedAt: now,
      power: t.basePower + t.chargeGain * charge,
      spin:
        recipe === "topspin"
          ? "topspin"
          : recipe === "chop" || recipe === "drop"
            ? "backspin"
            : "flat",
      recipe,
      charge,
      preparedFor: held,
      overcharge: this.overcharge(now),
      aim: { ...aim },
      kind: source === "right" ? "defensive" : held > 0.16 ? "power" : "quick",
      startup: t.startup * (1 - charge * 0.16),
      recovery: t.recovery * (0.88 + charge * 0.24),
      sideSpin: clamp(aim.brush ?? 0, -0.5, 0.5),
    };
    this.charging = false;
    this.source = null;
    this.selection = recipe;
    this.recipe = recipe;
    this.shot = shot;
    return shot;
  }
  tap(now: number, recipe: ShotRecipe, aim: Aim) {
    this.cancelCharge();
    this.recipe = recipe;
    this.begin(now, "mouse");
    return this.release(now, "mouse", aim)!;
  }
  cancelCharge() {
    this.charging = false;
    this.source = null;
  }
  cancel() {
    this.cancelCharge();
    this.shot = null;
  }
}
