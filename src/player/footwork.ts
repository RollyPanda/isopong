import { FOOTWORK_CONFIG as C } from "../game/balance.ts";
import {
  integrateFlight,
  bounceFlight,
  SURFACE,
  tableContact,
} from "../game/ball-physics.ts";
import type { Flight, V3 } from "../game/ball-physics.ts";
import { resolveMovement } from "./physics.ts";
export type MovementMode = "automatic" | "assisted" | "manual";
export interface Intercept {
  body: { x: number; z: number };
  ball: V3;
  after: number;
  feasible: boolean;
}
/** Predict only observable flight state; never reads opponent input or a future stroke. */
export function predictFootwork(
  flight: Flight,
  body: { x: number; z: number },
  side: 0 | 1,
  requiredBounces: number,
): Intercept | null {
  const f = structuredClone(flight),
    facing = side === 0 ? 1 : -1;
  let needed = requiredBounces,
    best: Intercept | null = null,
    bestScore = Infinity;
  for (let i = 0; i < 600; i++) {
    const old = { ...f.position };
    integrateFlight(f, 1 / 240);
    const table = tableContact(old, f.position);
    if (table && f.velocity.y < 0) {
      if (needed === 0) break;
      needed--;
      f.position.y = SURFACE + (SURFACE - f.position.y) * 0.88;
      bounceFlight(f);
    }
    if (f.position.y < 0.2) break;
    if (
      needed > 0 ||
      f.position.z * facing < 0.5 ||
      f.position.y < C.minimumContactHeight ||
      f.position.y > C.maximumContactHeight ||
      i % 4
    )
      continue;
    const candidate = {
      x: Math.max(-1.8, Math.min(1.8, f.position.x - facing * 0.06)),
      z: facing * Math.max(1.6, Math.abs(f.position.z) + C.contactLead),
    };
    const time = (i + 1) / 240;
    const travel =
      Math.max(
        Math.abs(candidate.x - body.x) / C.maximumLateralSpeed,
        Math.abs(candidate.z - body.z) / C.forwardSpeed,
      ) + C.reactionTime;
    const feasible = travel < time + 0.07;
    const score =
      (feasible ? 0 : 5 + travel - time) +
      Math.abs(candidate.z - facing * C.readyDepth) * 0.16 +
      Math.abs(f.position.y - 1.18) * 0.4 +
      time * 0.04;
    if (score < bestScore) {
      bestScore = score;
      best = {
        body: candidate,
        ball: { ...f.position },
        after: time,
        feasible,
      };
    }
  }
  return best;
}
/** Same bounded motor for human automatic/manual input and CPU targets. */
export class FootworkMotor {
  velocity = { x: 0, z: 0 };
  accelerationVector = { x: 0, z: 0 };
  step(
    body: { x: number; z: number },
    target: { x: number; z: number },
    dt: number,
    side: 0 | 1,
    speedFactor = 1,
    recovering = false,
  ) {
    if (dt <= 0) return { ...body };
    const facing = side === 0 ? 1 : -1,
      forward = (target.z - body.z) * facing < 0;
    const maxX = C.maximumLateralSpeed * speedFactor,
      maxZ = (forward ? C.forwardSpeed : C.backwardSpeed) * speedFactor;
    let tx = Math.max(-maxX, Math.min(maxX, (target.x - body.x) * 7)),
      tz = Math.max(-maxZ, Math.min(maxZ, (target.z - body.z) * 7));
    const ellipse = Math.hypot(tx / maxX, tz / maxZ);
    if (ellipse > 1) {
      tx /= ellipse;
      tz /= ellipse;
    }
    if (recovering) {
      tx *= C.recoverySpeedFactor;
      tz *= C.recoverySpeedFactor;
    }
    const turning = tx * this.velocity.x + tz * this.velocity.z < 0;
    const stopping =
      Math.hypot(tx, tz) < Math.hypot(this.velocity.x, this.velocity.z);
    const acceleration = turning
      ? C.directionChange
      : stopping
        ? C.deceleration
        : C.acceleration;
    const a = 1 - Math.exp(-acceleration * dt);
    const old = { ...this.velocity };
    this.velocity.x += (tx - this.velocity.x) * a;
    this.velocity.z += (tz - this.velocity.z) * a;
    this.accelerationVector = {
      x: (this.velocity.x - old.x) / dt,
      z: (this.velocity.z - old.z) / dt,
    };
    const [x, depth] = resolveMovement(
      body.x,
      body.z * facing,
      this.velocity.x * dt,
      this.velocity.z * dt * facing,
    );
    if (Math.abs(x - body.x) < 1e-8) this.velocity.x = 0;
    if (Math.abs(depth - body.z * facing) < 1e-8) this.velocity.z = 0;
    return { x, z: depth * facing };
  }
  reset() {
    this.velocity = { x: 0, z: 0 };
  }
}
