import {
  CPU_CONFIG,
  CPU_SHOT_CONTEXT as C,
  type ShotRecipe,
} from "./balance.ts";
import type { ContactAssessment } from "./contact-evaluation.ts";

/** Decisions use observable flight/body state. No rally-count scripts or hidden inputs. */
export function chooseCPURecipe(
  contact: ContactAssessment,
  difficulty: keyof typeof CPU_CONFIG,
  opponentDepth: number,
  bodyDepth: number,
  roll: number,
): ShotRecipe {
  const p = CPU_CONFIG[difficulty];
  const rushed = contact.after < C.rushedHorizon;
  if (
    contact.recovery > Math.max(0.15, contact.after - 0.05) ||
    (rushed &&
      (contact.balance < C.weakBalance ||
        contact.displacement > C.stretchedDistance))
  )
    return Math.abs(bodyDepth) > 3.1 && roll < p.lobChance ? "lob" : "block";
  let opportunity: { recipe: ShotRecipe; chance: number } | null = null;
  if (
    contact.point.y > C.attackingHeight &&
    contact.speed < C.attackingSpeed &&
    contact.preparation > 0.28
  )
    opportunity = { recipe: "smash", chance: p.attackChance };
  else if (contact.speed > C.pressureSpeed)
    opportunity = { recipe: "block", chance: p.blockChance };
  const short = Math.abs(contact.point.z) < C.shortDepth;
  if (!opportunity && short && contact.spin < -0.35)
    opportunity = { recipe: "chop", chance: p.pushChance };
  if (
    !opportunity &&
    short &&
    contact.speed < 5.2 &&
    contact.balance > 0.65 &&
    contact.preparation > 0.22 &&
    Math.abs(opponentDepth) > 2.95
  )
    opportunity = { recipe: "drop", chance: p.dropChance };
  let cursor = Math.max(0, Math.min(0.999999, roll));
  if (opportunity) {
    if (cursor < opportunity.chance) return opportunity.recipe;
    cursor = (cursor - opportunity.chance) / (1 - opportunity.chance);
  }
  for (const recipe of ["topspin", "chop", "block", "lob"] as const) {
    cursor -= p.neutralShots[recipe];
    if (cursor < 0) return recipe;
  }
  return "topspin";
}

/** A missed stroke is a single failed physical attempt, never a gifted point. */
export function cpuTimingError(
  contact: ContactAssessment,
  difficulty: keyof typeof CPU_CONFIG,
  jitter: number,
  lapse: number,
  magnitude: number,
) {
  const p = CPU_CONFIG[difficulty];
  const pressure =
    Math.max(0, contact.speed - 6) * 0.018 + (1 - contact.balance) * 0.12;
  const sign = jitter < 0.5 ? -1 : 1;
  if (lapse < Math.min(0.55, p.executionLapse + pressure))
    return sign * contact.missTolerance * (1.15 + magnitude * 0.6);
  return (jitter * 2 - 1) * p.timingError * (1 + (1 - contact.balance) * 1.5);
}
