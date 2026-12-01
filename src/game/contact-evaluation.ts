import { devSettings } from "./dev-settings.ts";
import {
  CONTACT_CONFIG as C,
  FOOTWORK_CONFIG as M,
  SHOT_TUNING,
} from "./balance.ts";
import type { ShotRecipe, ShotVariation } from "./balance.ts";
import { reachSolution } from "./contact.ts";
import { FootworkMotor } from "../player/footwork.ts";
import type { V3 } from "./ball-physics.ts";
import type { Stroke } from "./stroke.ts";
export interface BodyCondition {
  x: number;
  z: number;
  vx?: number;
  vz?: number;
  recovery?: number;
}
export interface ContactInput {
  side: 0 | 1;
  point: V3;
  incoming: V3;
  spin: number;
  sideSpin: number;
  body: BodyCondition;
  after: number;
  preparation: number;
  charge: number;
  selected: ShotRecipe;
  bounce?: V3 | null;
  preparedFor?: number;
}
export interface ContactAssessment {
  selected: ShotRecipe;
  variation: ShotVariation;
  reachable: boolean;
  canPrepare: boolean;
  point: V3;
  incoming: V3;
  spin: number;
  sideSpin: number;
  bounce: V3 | null;
  speed: number;
  angle: number;
  preparation: number;
  after: number;
  displacement: number;
  balance: number;
  recovery: number;
  compatibility: number;
  maxPower: number;
  spinEfficiency: number;
  goodTolerance: number;
  perfectTolerance: number;
  missTolerance: number;
  momentum: { x: number; z: number };
  cue: string;
  reasons: string[];
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function contactBodyTarget(
  point: V3,
  side: 0 | 1,
  selected: ShotRecipe = "topspin",
) {
  const facing = side === 0 ? 1 : -1;
  const baseLead =
    selected === "smash"
      ? 0.56
      : selected === "drop" || selected === "chop"
        ? 0.44
        : M.contactLead;
  const lead = Math.max(0.32, baseLead - Math.max(0, 1.05 - point.y) * 0.45);
  return {
    x: clamp(point.x - facing * 0.06, -2.5, 2.5),
    z: facing * Math.max(1.6, Math.abs(point.z) + lead),
  };
}
/** Both competitors use this same observable-ball / bounded-body contact model. */
export function evaluateContact(i: ContactInput): ContactAssessment {
  const speed = Math.hypot(i.incoming.x, i.incoming.y, i.incoming.z),
    tuning = SHOT_TUNING[i.selected];
  const target = contactBodyTarget(i.point, i.side, i.selected),
    reach = reachSolution(i.point, i.body, i.side);
  const vx = i.body.vx ?? 0,
    vz = i.body.vz ?? 0;
  const displacement = Math.hypot(target.x - i.body.x, target.z - i.body.z);
  const movement = Math.hypot(vx, vz);
  const away =
    displacement > 0.02
      ? Math.max(
          0,
          ((i.body.x - target.x) * vx + (i.body.z - target.z) * vz) /
            displacement,
        )
      : 0;
  const recovery = Math.max(0, i.body.recovery ?? 0);
  const balance = clamp(
    1 -
      Math.max(0, reach.distance - 0.43) * 0.65 -
      movement * 0.085 -
      away * 0.1 -
      Math.min(0.6, recovery) * 0.36,
    C.minimumBalance,
    1,
  );
  let canPrepare = reach.reachable;
  if (!canPrepare && i.after > M.reactionTime) {
    const motor = new FootworkMotor();
    motor.velocity = { x: vx, z: vz };
    let body = { x: i.body.x, z: i.body.z };
    const horizon = Math.min(2.5, i.after - M.reactionTime);
    for (let t = 0; t < horizon; t += 1 / 120)
      body = motor.step(
        body,
        target,
        Math.min(1 / 120, horizon - t),
        i.side,
        1,
        recovery > t,
      );
    canPrepare = reachSolution(i.point, body, i.side).reachable;
  }
  const short = Math.abs(i.point.z) < C.shortDepth && i.point.y < C.lowHeight;
  let variation: ShotVariation = i.selected;
  if (i.selected === "topspin")
    variation = short
      ? "flick"
      : i.spin > 0.32 && speed > 3
        ? "counterloop"
        : "topspin";
  if (i.selected === "chop" && short) variation = "push";
  if (
    i.selected === "block" &&
    (i.preparedFor ?? 0) > 0.19 &&
    balance > 0.76 &&
    i.point.y > 1.02 &&
    i.preparation > 0.22
  )
    variation = "punch-block";
  const available = Math.max(0, i.preparation - recovery * 0.65);
  const prepFactor = clamp(
    0.55 + (available / Math.max(0.04, tuning.preparation)) * 0.45,
    0.35,
    1,
  );
  let compatibility = 1,
    force = 1,
    spinEfficiency = tuning.spin;
  const reasons: string[] = [];
  if (i.selected === "smash") {
    const high = clamp((i.point.y - 1.12) / 0.5),
      weak = clamp(1 - (speed - 4) * 0.055, 0.4, 1);
    compatibility = clamp(
      0.36 + high * 0.7 - Math.max(0, -i.spin) * 0.18,
      0.23,
      1,
    );
    force = (0.48 + 0.56 * high) * weak;
    if (high < 0.55) reasons.push("LOW SMASH CONTACT");
    if (i.spin < -0.6) reasons.push("BACKSPIN NEEDS LIFT");
  } else if (i.selected === "drop") {
    compatibility = clamp(1 - Math.max(0, speed - 5) * 0.09, 0.28, 1);
    force = 0.38;
    compatibility *= clamp(
      1 - Math.max(0, Math.abs(i.point.z) - 1.35) * C.dropDepthPenalty,
      0.48,
      1,
    );
    if (Math.abs(i.point.z) > 1.8)
      reasons.push("DEEP CONTACT LIMITS SOFT TOUCH");
    if (speed > 7) reasons.push("PACE TOO HIGH FOR SOFT CONTACT");
  } else if (i.selected === "block") {
    force = variation === "punch-block" ? 0.78 : 0.58;
    compatibility = clamp(
      0.91 + Math.max(0, i.spin) * 0.08 - Math.max(0, -i.spin) * 0.13,
      0.55,
      1,
    );
  } else if (i.selected === "chop") {
    force = 0.62;
    compatibility = clamp(0.91 + Math.max(0, i.spin) * 0.08, 0.75, 1);
  } else if (i.selected === "lob") {
    force = 0.7;
    compatibility = clamp(0.88 + Math.max(0, 1 - balance) * 0.2, 0.7, 1);
  } else {
    compatibility = clamp(0.98 - Math.max(0, -i.spin - 0.35) * 0.19, 0.6, 1);
    if (variation === "counterloop")
      spinEfficiency *= 1.2 + Math.max(0, i.spin) * 0.15;
    if (variation === "flick") spinEfficiency *= 1.08;
  }
  if (available < tuning.preparation * 0.5) reasons.push("RUSHED PREPARATION");
  if (balance < 0.65) reasons.push("OFF BALANCE");
  if (recovery > 0.08) reasons.push("STROKE RECOVERY");
  if (reach.distance > 0.67) reasons.push("STRETCHED CONTACT");
  const defense = ["block", "lob", "chop"].includes(i.selected);
  const timingScale = clamp(
    (1 -
      Math.max(0, speed - C.neutralSpeed) * 0.025 -
      Math.max(0, Math.abs(i.spin) - 0.3) * 0.08) *
      (0.76 + 0.24 * balance) *
      (1 - Math.min(0.5, recovery) * (defense ? 0.14 : 0.35)) *
      (0.94 + Math.min(0.6, available) * 0.16),
    C.minimumWindowScale,
    C.maximumWindowScale,
  );
  const windowScale = devSettings.enabled ? devSettings.timingScale : 1;
  const goodTolerance = tuning.good * timingScale * windowScale;
  const maxPower = clamp(
    force *
      (0.68 + 0.32 * balance) *
      (defense ? 0.85 + 0.15 * prepFactor : prepFactor) *
      compatibility,
    C.minimumForce,
    1.05,
  );
  const cue = !canPrepare
    ? "OUT OF REACH"
    : balance < 0.6
      ? "OFF BALANCE"
      : Math.abs(i.spin) > C.heavySpin
        ? "HEAVY SPIN"
        : speed > C.pressureSpeed || recovery > 0.12
          ? "UNDER PRESSURE"
          : i.point.y > C.smashHeight && speed < 5.8
            ? "ATTACKING OPPORTUNITY"
            : "";
  return {
    selected: i.selected,
    variation,
    reachable: reach.reachable,
    canPrepare,
    point: { ...i.point },
    incoming: { ...i.incoming },
    spin: i.spin,
    sideSpin: i.sideSpin,
    bounce: i.bounce ? { ...i.bounce } : null,
    speed,
    angle: Math.atan2(i.incoming.y, Math.hypot(i.incoming.x, i.incoming.z)),
    preparation: available,
    after: i.after,
    displacement,
    balance,
    recovery,
    compatibility,
    maxPower,
    spinEfficiency: spinEfficiency * (0.78 + 0.22 * balance),
    goodTolerance,
    perfectTolerance: clamp(
      goodTolerance * C.perfectFraction,
      C.minimumPerfect * windowScale,
      C.maximumPerfect * windowScale,
    ),
    missTolerance: goodTolerance * C.missWindowMultiplier,
    momentum: { x: vx, z: vz },
    cue,
    reasons,
  };
}
export function evaluatedTiming(error: number, c: ContactAssessment) {
  const absolute = Math.abs(error);
  return {
    quality: clamp(
      1 -
        Math.max(0, absolute - c.perfectTolerance) /
          (c.missTolerance - c.perfectTolerance),
    ),
    label:
      absolute <= c.perfectTolerance
        ? "PERFECT"
        : absolute <= c.goodTolerance
          ? "GOOD"
          : error < 0
            ? "EARLY"
            : "LATE",
    valid: absolute <= c.missTolerance,
  };
}
/** Force/spin limits describe what the paddle/body can impart; no random quality scatter. */
export function resolveContactStroke(
  shot: Stroke,
  c: ContactAssessment,
  error: number,
): Stroke {
  const timing = evaluatedTiming(error, c),
    bodyEfficiency = 0.72 + 0.28 * c.balance;
  const power =
    Math.min(shot.power, c.maxPower) *
    (0.68 + 0.32 * timing.quality) *
    bodyEfficiency;
  const spin = shot.directionalSpin
    ? shot.spin
    : c.selected === "topspin"
      ? "topspin"
      : c.selected === "chop" || c.selected === "drop"
        ? "backspin"
        : "flat";
  return {
    ...shot,
    power,
    spin,
    variation: c.variation,
    assessment: c,
    timingQuality: timing.quality,
    spinMultiplier: (shot.spinMultiplier ?? 1) * c.spinEfficiency,
    targetBias: {
      x:
        c.momentum.x * C.targetMomentumTransfer +
        c.incoming.x * (1 - c.compatibility) * C.incomingLateralTransfer,
      depth:
        c.selected === "drop"
          ? Math.max(0, c.speed - 6) * 0.065 +
            Math.max(0, Math.abs(c.point.z) - 1.35) * C.dropDepthPenalty
          : 0,
    },
    residualSpin: shot.directionalSpin
      ? 0
      : c.spin *
        (c.selected === "block" ? 0.12 : c.selected === "lob" ? 0.08 : 0.04),
    paddleAngle:
      (spin === "topspin" ? -0.38 : spin === "backspin" ? 0.48 : -0.08) +
      Math.max(0, -c.spin) * (c.selected === "topspin" ? -0.09 : 0.04) +
      (error / c.goodTolerance) * 0.045,
  };
}
