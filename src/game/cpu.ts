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
  if (
    contact.point.y > C.attackingHeight &&
    contact.speed < C.attackingSpeed &&
    contact.preparation > 0.28
  )
    return roll < p.attackChance ? "smash" : "topspin";
  if (contact.speed > C.pressureSpeed)
    return roll < p.blockChance ? "block" : "topspin";
  const short = Math.abs(contact.point.z) < C.shortDepth;
  if (short && contact.spin < -0.35)
    return roll < p.pushChance ? "chop" : "topspin";
  if (
    short &&
    contact.speed < 5.2 &&
    contact.balance > 0.65 &&
    contact.preparation > 0.22 &&
    Math.abs(opponentDepth) > 2.95
  )
    return roll < p.dropChance ? "drop" : "topspin";
  let cursor = Math.max(0, Math.min(0.999999, roll));
  for (const recipe of ["topspin", "chop", "block"] as const) {
    cursor -= p.neutralShots[recipe];
    if (cursor < 0) return recipe;
  }
  return "topspin";
}
