import { FOCUS_CONFIG } from "./balance.ts";
import type { Aim, Stroke } from "./stroke.ts";
export type FocusState =
  | "READY"
  | "CHARGING"
  | "ACTIVATING"
  | "AIMING"
  | "EXECUTING"
  | "RECOVERY"
  | "UNAVAILABLE";
export interface FocusConfig {
  usesPerRally: number;
  opponentShotWindow: number;
  triggerPower: number;
  minimumCharge: number;
  activationTimingTolerance: number;
  slowMotionSpeed: number;
  maximumAimingDuration: number;
  shotPowerMultiplier: number;
  spinMultiplier: number;
  recoveryDuration: number;
  activationDuration: number;
  restoreDuration: number;
}
export interface FocusAvailability {
  available(owner: 0 | 1): boolean;
  consume(owner: 0 | 1): boolean;
  newRally(): void;
}
/** A replaceable policy: an earned meter/cooldown can implement the same authority interface. */
export class RallyFocusAvailability implements FocusAvailability {
  private uses: [number, number] = [0, 0];
  constructor(readonlyLimit = 1) {
    this.limit = readonlyLimit;
  }
  private limit: number;
  available(owner: 0 | 1) {
    return this.uses[owner] < this.limit;
  }
  consume(owner: 0 | 1) {
    if (!this.available(owner)) return false;
    this.uses[owner]++;
    return true;
  }
  newRally() {
    this.uses = [0, 0];
  }
}
export interface FocusCommand {
  activationId: number;
  rallyId: number;
  owner: 0 | 1;
  stroke: Stroke;
  target: Aim;
}
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
/** Pure, serializable-command state machine. Only updateReal() advances its countdown. */
export class FocusShot {
  state: FocusState = "READY";
  timeScale = 1;
  elapsed = 0;
  chargeDuration = 0;
  aimDuration = 0;
  command: FocusCommand | null = null;
  private armedIntent = false;
  get armed() {
    return this.state === "CHARGING" && this.armedIntent;
  }
  arm() {
    if (this.state !== "READY" || !this.availability.available(0)) return false;
    this.armedIntent = true;
    this.state = "CHARGING";
    this.chargeDuration = 0;
    return true;
  }
  activateArmed(
    stroke: Stroke,
    error: number,
    tolerance: number,
    reachable: boolean,
  ) {
    if (
      !this.armed ||
      !reachable ||
      stroke.kind === "quick" ||
      (stroke.preparedFor ?? 0) < this.config.minimumCharge ||
      Math.abs(error) >
        Math.min(tolerance, this.config.activationTimingTolerance)
    ) {
      this.cancelCharge();
      return false;
    }
    const result = this.tryTrigger({ ...stroke, timingError: error }, true);
    this.armedIntent = false;
    return result;
  }
  private sequence = 0;
  private rallyId = 0;
  private delivered = false;
  private contactDone = false;
  readonly config: FocusConfig;
  readonly availability: FocusAvailability;
  constructor(
    config: FocusConfig = FOCUS_CONFIG,
    availability?: FocusAvailability,
  ) {
    this.config = { ...config };
    this.availability =
      availability ?? new RallyFocusAvailability(config.usesPerRally);
  }
  get aiming() {
    return this.state === "ACTIVATING" || this.state === "AIMING";
  }
  get active() {
    return this.aiming || this.state === "EXECUTING";
  }
  get remaining() {
    return Math.max(0, this.config.maximumAimingDuration - this.aimDuration);
  }
  beginCharge() {
    if (this.state === "READY") {
      this.state = "CHARGING";
      this.chargeDuration = 0;
    }
  }
  cancelCharge() {
    this.armedIntent = false;
    if (this.state === "CHARGING")
      this.state = this.availability.available(0) ? "READY" : "UNAVAILABLE";
  }
  tryActivate(
    stroke: Stroke,
    timingError: number,
    reachable: boolean,
    owner: 0 | 1 = 0,
  ) {
    if (
      this.state !== "CHARGING" ||
      this.chargeDuration < this.config.minimumCharge ||
      stroke.kind !== "power" ||
      !reachable ||
      Math.abs(timingError) > this.config.activationTimingTolerance ||
      !this.availability.consume(owner)
    ) {
      this.cancelCharge();
      return false;
    }
    this.command = {
      activationId: ++this.sequence,
      rallyId: this.rallyId,
      owner,
      stroke: structuredClone(stroke),
      target: { ...stroke.aim },
    };
    this.state = "ACTIVATING";
    this.elapsed = this.aimDuration = 0;
    this.delivered = false;
    this.contactDone = false;
    return true;
  }
  /** Dedicated tactical trigger; timing/reach eligibility is owned by match authority. */
  tryTrigger(stroke: Stroke, eligible: boolean, owner: 0 | 1 = 0) {
    if (
      !eligible ||
      !["READY", "CHARGING"].includes(this.state) ||
      !this.availability.consume(owner)
    )
      return false;
    this.command = {
      activationId: ++this.sequence,
      rallyId: this.rallyId,
      owner,
      stroke: structuredClone(stroke),
      target: { ...stroke.aim },
    };
    this.state = "ACTIVATING";
    this.elapsed = this.aimDuration = 0;
    this.delivered = this.contactDone = false;
    return true;
  }
  setTarget(target: Aim) {
    if (this.aiming && this.command) this.command.target = { ...target };
  }
  confirm() {
    if (!this.aiming) return false;
    this.state = "EXECUTING";
    this.elapsed = 0;
    return true;
  }
  updateReal(dt: number) {
    if (dt < 0 || !Number.isFinite(dt)) return;
    this.elapsed += dt;
    if (this.state === "CHARGING") this.chargeDuration += dt;
    if (this.state === "ACTIVATING") {
      this.timeScale =
        1 -
        (1 - this.config.slowMotionSpeed) *
          smooth(this.elapsed / this.config.activationDuration);
      if (this.elapsed >= this.config.activationDuration) {
        this.state = "AIMING";
        this.elapsed = 0;
        this.timeScale = this.config.slowMotionSpeed;
      }
    } else if (this.state === "AIMING") {
      this.timeScale = this.config.slowMotionSpeed;
      this.aimDuration += dt;
      if (this.aimDuration >= this.config.maximumAimingDuration) this.confirm();
    } else if (this.state === "EXECUTING") {
      this.timeScale =
        this.config.slowMotionSpeed +
        (1 - this.config.slowMotionSpeed) *
          smooth(this.elapsed / this.config.restoreDuration);
      if (this.elapsed >= this.config.restoreDuration && this.contactDone) {
        this.state = "RECOVERY";
        this.elapsed = 0;
        this.timeScale = 1;
      }
    } else if (this.state === "RECOVERY") {
      this.timeScale = 1;
      if (this.elapsed >= this.config.recoveryDuration)
        this.state = this.availability.available(0) ? "READY" : "UNAVAILABLE";
    } else this.timeScale = 1;
  }
  takeExecution(): FocusCommand | null {
    if (this.state !== "EXECUTING" || !this.command || this.delivered)
      return null;
    this.delivered = true;
    const command = structuredClone(this.command);
    command.stroke.aim = { ...command.target };
    command.stroke.power = Math.min(
      1.15,
      command.stroke.power * this.config.shotPowerMultiplier,
    );
    command.stroke.spinMultiplier = this.config.spinMultiplier;
    command.stroke.focusId = command.activationId;
    return command;
  }
  contactCompleted() {
    if (this.state === "EXECUTING") this.contactDone = true;
  }
  resetRally(rallyId = this.rallyId + 1) {
    this.rallyId = rallyId;
    this.armedIntent = false;
    this.availability.newRally();
    this.state = this.availability.available(0) ? "READY" : "UNAVAILABLE";
    this.timeScale = 1;
    this.elapsed = this.aimDuration = this.chargeDuration = 0;
    this.command = null;
    this.delivered = false;
  }
  abort() {
    this.armedIntent = false;
    this.state = this.availability.available(0) ? "READY" : "UNAVAILABLE";
    this.timeScale = 1;
    this.command = null;
    this.delivered = false;
  }
}
