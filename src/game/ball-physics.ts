import { devSettings } from "./dev-settings.ts";
import { CONTACT_CONFIG, SHOT_FLIGHT } from "./balance.ts";
import { BALL_RADIUS, TABLE } from "../core/config.ts";
import type { Aim, Spin, Stroke } from "./stroke.ts";
import { clamp, timingQuality, PERFECT_WINDOW } from "./stroke.ts";
export interface V3 {
  x: number;
  y: number;
  z: number;
}
export interface Flight {
  position: V3;
  velocity: V3;
  spin: number;
  sideSpin?: number;
}
export const SURFACE = TABLE.height + BALL_RADIUS;
export const G = 9.81;
// 40 mm, 2.7 g ball. Spin remains normalized for accessible stroke controls.
export const BALL_MATERIAL = {
  mass: 0.0027,
  airDensity: 1.225,
  dragCoefficient: 0.47,
  spinSurfaceSpeed: 8,
  restitution: 0.88,
  friction: 0.2,
  inertiaRatio: 2 / 3,
  sideSpinRetention: 0.94,
} as const;
/** World angular velocity in rad/s, shared by physical spin and the rendered seam. */
export function angularVelocity(f: Flight): V3 {
  const horizontal = Math.hypot(f.velocity.x, f.velocity.z);
  const scale = BALL_MATERIAL.spinSurfaceSpeed / BALL_RADIUS;
  return {
    x: horizontal ? (f.spin * scale * f.velocity.z) / horizontal : 0,
    y: (f.sideSpin ?? 0) * scale,
    z: horizontal ? (-f.spin * scale * f.velocity.x) / horizontal : 0,
  };
}
export const AIR = {
  drag:
    (0.5 *
      BALL_MATERIAL.airDensity *
      Math.PI *
      BALL_RADIUS ** 2 *
      BALL_MATERIAL.dragCoefficient) /
    BALL_MATERIAL.mass,
  magnus: 1.45,
  spinDecay: 0.18,
} as const;
/** Signed transverse spin: +topspin dips, -backspin lifts. Magnus is perpendicular to velocity. */
export function aerodynamicForces(f: Flight) {
  const v = f.velocity,
    speed = Math.hypot(v.x, v.y, v.z),
    horizontal = Math.hypot(v.x, v.z);
  const spinScale = devSettings.enabled ? devSettings.spinScale : 1;
  const side = AIR.magnus * (f.sideSpin ?? 0) * spinScale;
  const d =
      AIR.drag * speed * (devSettings.enabled ? devSettings.dragScale : 1),
    lift = AIR.magnus * f.spin * spinScale;
  return {
    drag: { x: -d * v.x, y: -d * v.y, z: -d * v.z },
    // omega cross velocity: perpendicular to travel, including its vertical component.
    magnus:
      horizontal > 1e-9 && (f.spin !== 0 || side !== 0)
        ? {
            x: (lift * v.y * v.x) / horizontal + side * v.z,
            y: -lift * horizontal,
            z: (lift * v.y * v.z) / horizontal - side * v.x,
          }
        : { x: 0, y: 0, z: 0 },
  };
}
export function acceleration(f: Flight): V3 {
  const forces = aerodynamicForces(f);
  return {
    x: forces.drag.x + forces.magnus.x,
    y: -G + forces.drag.y + forces.magnus.y,
    z: forces.drag.z + forces.magnus.z,
  };
}
export function integrateFlight(f: Flight, dt: number) {
  const a = acceleration(f);
  for (const axis of ["x", "y", "z"] as const) {
    f.position[axis] += f.velocity[axis] * dt + 0.5 * a[axis] * dt * dt;
    f.velocity[axis] += a[axis] * dt;
  }
  f.spin *= Math.exp(-AIR.spinDecay * dt);
  if (f.sideSpin) f.sideSpin *= Math.exp(-AIR.spinDecay * dt);
}
export interface NetContact {
  x: number;
  y: number;
  z: number;
  side: number;
  tape: boolean;
}
export function netContact(previous: V3, current: V3): NetContact | null {
  if (previous.z === current.z || previous.z * current.z > 0) return null;
  const t = previous.z / (previous.z - current.z),
    x = previous.x + (current.x - previous.x) * t,
    y = previous.y + (current.y - previous.y) * t;
  const top = TABLE.height + TABLE.netHeight;
  if (
    Math.abs(x) > TABLE.width / 2 + 0.08 + BALL_RADIUS ||
    y + BALL_RADIUS < TABLE.height ||
    y - BALL_RADIUS > top
  )
    return null;
  return { x, y, z: 0, side: previous.z >= 0 ? 1 : -1, tape: y >= top - 0.008 };
}
export function collideNet(f: Flight, contact: NetContact) {
  if (contact.tape) {
    f.position.y = TABLE.height + TABLE.netHeight + BALL_RADIUS + 0.001;
    f.velocity.x *= 0.82;
    f.velocity.z *= 0.58;
    f.velocity.y = Math.max(0.48, Math.abs(f.velocity.y) * 0.35);
  } else {
    f.position.z = contact.side * (BALL_RADIUS + 0.003);
    f.velocity.x *= 0.6;
    f.velocity.y *= 0.45;
    f.velocity.z = -f.velocity.z * 0.22;
  }
  f.spin *= 0.5;
}
/** Swept sphere-center crossing of the table top; edge misses remain out. */
export function tableContact(
  previous: V3,
  current: V3,
): (V3 & { normal: V3; edge: boolean }) | null {
  const halfX = TABLE.width / 2,
    halfZ = TABLE.length / 2;
  if (previous.y >= SURFACE && current.y < SURFACE) {
    const t = (previous.y - SURFACE) / (previous.y - current.y),
      x = previous.x + (current.x - previous.x) * t,
      z = previous.z + (current.z - previous.z) * t;
    if (Math.abs(x) <= halfX && Math.abs(z) <= halfZ)
      return { x, y: SURFACE, z, normal: { x: 0, y: 1, z: 0 }, edge: false };
  }
  // Swept sphere against the table's thin edge slab. Slab expansion includes ball radius.
  const lower = {
    x: -halfX - BALL_RADIUS,
    y: TABLE.height - TABLE.thickness - BALL_RADIUS,
    z: -halfZ - BALL_RADIUS,
  };
  const upper = { x: halfX + BALL_RADIUS, y: SURFACE, z: halfZ + BALL_RADIUS };
  let enter = 0,
    exit = 1,
    normal: V3 = { x: 0, y: 0, z: 0 };
  for (const axis of ["x", "y", "z"] as const) {
    const d = current[axis] - previous[axis];
    if (Math.abs(d) < 1e-10) {
      if (previous[axis] < lower[axis] || previous[axis] > upper[axis])
        return null;
      continue;
    }
    const a = (lower[axis] - previous[axis]) / d,
      b = (upper[axis] - previous[axis]) / d;
    const near = Math.min(a, b),
      far = Math.max(a, b);
    if (near > enter) {
      enter = near;
      normal = { x: 0, y: 0, z: 0 };
      normal[axis] = d > 0 ? -1 : 1;
    }
    exit = Math.min(exit, far);
    if (enter > exit) return null;
  }
  if (enter <= 0 || enter > 1 || normal.y < 0) return null;
  return {
    x: previous.x + (current.x - previous.x) * enter,
    y: previous.y + (current.y - previous.y) * enter,
    z: previous.z + (current.z - previous.z) * enter,
    normal,
    edge: true,
  };
}
export function bounceFlight(f: Flight, normal: V3 = { x: 0, y: 1, z: 0 }) {
  if (normal.y < 0.9) {
    const dot =
      f.velocity.x * normal.x +
      f.velocity.y * normal.y +
      f.velocity.z * normal.z;
    f.velocity.x -= 1.6 * dot * normal.x;
    f.velocity.y -= 1.6 * dot * normal.y;
    f.velocity.z -= 1.6 * dot * normal.z;
    f.spin *= 0.6;
    if (f.sideSpin) f.sideSpin *= 0.6;
    return;
  }
  if (f.velocity.y >= 0) return;
  const incomingY = -f.velocity.y;
  const horizontal = Math.hypot(f.velocity.x, f.velocity.z);
  const surfaceSpin = f.spin * BALL_MATERIAL.spinSurfaceSpeed;
  // Sliding friction removes contact-point slip, transferring energy between
  // translation and shell rotation. The normal impulse bounds the tangential one.
  const slip = horizontal - surfaceSpin;
  const impulseLimit =
    BALL_MATERIAL.friction * (1 + BALL_MATERIAL.restitution) * incomingY;
  const delta = clamp(
    -slip / (1 + 1 / BALL_MATERIAL.inertiaRatio),
    -impulseLimit,
    impulseLimit,
  );
  if (horizontal > 1e-9) {
    const scale = (horizontal + delta) / horizontal;
    f.velocity.x *= scale;
    f.velocity.z *= scale;
    f.spin =
      ((surfaceSpin - delta / BALL_MATERIAL.inertiaRatio) /
        BALL_MATERIAL.spinSurfaceSpeed) *
      Math.sign(horizontal + delta || 1);
  }
  f.velocity.y = incomingY * BALL_MATERIAL.restitution;
  // sideSpin is rotation about vertical: it curves the flight but cannot impart
  // a fictitious lateral impulse at the bottom of a sphere on a horizontal table.
  if (f.sideSpin) f.sideSpin *= BALL_MATERIAL.sideSpinRetention;
}
export function spinValue(spin: Spin, power: number, quality = 1) {
  return (
    (spin === "topspin" ? 1 : spin === "backspin" ? -1 : 0) *
    (0.42 + power * 0.58) *
    (0.45 + 0.55 * quality)
  );
}
/** The visible target is the intended landing point, independent of spin and power. */
export function aimTarget(origin: V3, aim: Aim): V3 {
  return {
    x: clamp(
      -Math.tan(aim.yaw) * 2.4 + aim.x * 0.2,
      -TABLE.width / 2 + 0.085,
      TABLE.width / 2 - 0.085,
    ),
    y: SURFACE,
    z:
      (origin.z > 0 ? -1 : 1) *
      clamp(0.78 + (aim.pitch + 0.42) * 2.35, 0.26, TABLE.length / 2 - 0.1),
  };
}
export function recipeAim(
  aim: Aim,
  recipe?: import("./balance.ts").ShotVariation,
): Aim {
  if (recipe === "push") return { ...aim, pitch: Math.min(-0.54, aim.pitch) };
  if (recipe === "drop") return { ...aim, pitch: Math.min(-0.57, aim.pitch) };
  if (recipe === "lob") return { ...aim, pitch: Math.max(-0.32, aim.pitch) };
  return { ...aim };
}
/** Calibrate against the same fixed-step drag and Magnus physics used by live play. */
export function strokeFlight(
  origin: V3,
  shot: Stroke,
  error: number,
  incomingSpin = 0,
  lateralSign = 1,
): Flight {
  const start = { ...origin, y: Math.max(SURFACE + 0.025, origin.y) };
  const target = aimTarget(
      start,
      recipeAim(
        shot.aim,
        shot.focusId ? undefined : (shot.variation ?? shot.recipe),
      ),
    ),
    quality = timingQuality(error);
  if (shot.targetBias) {
    target.x += shot.targetBias.x;
    target.z += (start.z > 0 ? -1 : 1) * shot.targetBias.depth;
  }
  const spin =
      (spinValue(shot.spin, shot.power, shot.timingQuality ?? quality) +
        (shot.residualSpin ?? 0)) *
      (shot.spinMultiplier ?? 1) *
      (shot.variation === "counterloop"
        ? 1.2 + Math.max(0, incomingSpin) * 0.35
        : shot.variation === "flick"
          ? 1.15
          : 1),
    sideSpin = (shot.sideSpin ?? 0) * (shot.spinMultiplier ?? 1);
  const distance = Math.hypot(target.x - start.x, target.z - start.z);
  const profile = shot.recipe ? SHOT_FLIGHT[shot.recipe] : null;
  const speed = profile
    ? profile.speed +
      shot.power * profile.powerGain +
      Math.min(shot.incomingSpeed ?? 0, 14) * profile.incomingTransfer
    : 4.2 +
      shot.power * (3.3 + 0.5 * quality) +
      Math.min(shot.incomingSpeed ?? 0, 10) * 0.015;
  const counter =
    shot.variation === "counterloop"
      ? Math.max(0, incomingSpin) * 0.45
      : shot.variation === "punch-block"
        ? 0.55
        : 0;
  let duration = clamp(
    distance /
      (speed + counter + Math.abs(shot.paddleVelocity?.z ?? 0) * 0.012),
    profile?.minimumTime ?? 0.28,
    profile?.maximumTime ?? 0.88,
  );
  if (shot.recipe === "lob")
    duration =
      Math.max(
        duration,
        SHOT_FLIGHT.lob.minimumTime + shot.power * SHOT_FLIGHT.lob.liftPerPower,
      ) +
      (1 - (shot.assessment?.balance ?? 1)) * 0.18;
  if (shot.variation === "push") duration = Math.max(duration, 0.56);
  if (shot.recipe === "drop")
    duration = Math.max(duration, CONTACT_CONFIG.dropFlightMinimum);
  const maximumDuration = Math.max(1.16, profile?.maximumTime ?? 0);
  let flight: Flight = {
    position: start,
    velocity: { x: 0, y: 0, z: 0 },
    spin,
    sideSpin,
  };
  for (let attempt = 0; attempt < 16; attempt++) {
    const n = Math.ceil(duration * 240),
      time = n / 240,
      dt = 1 / 240;
    flight = {
      position: { ...start },
      velocity: {
        x: (target.x - start.x) / time,
        y: (SURFACE - start.y + 0.5 * G * time * time) / time,
        z: (target.z - start.z) / time,
      },
      spin,
      sideSpin,
    };
    // Shooting iteration compensates the coupled drag/Magnus forces in all axes.
    for (let iteration = 0; iteration < 14; iteration++) {
      const probe: Flight = {
        position: { ...start },
        velocity: { ...flight.velocity },
        spin,
        sideSpin,
      };
      for (let i = 0; i < n; i++) integrateFlight(probe, dt);
      const error = {
        x: target.x - probe.position.x,
        y: SURFACE - probe.position.y,
        z: target.z - probe.position.z,
      };
      if (Math.hypot(error.x, error.y, error.z) < 0.00002) break;
      for (const axis of ["x", "y", "z"] as const)
        flight.velocity[axis] += error[axis] / time;
    }
    const landing = predictLanding(flight);
    if (landing.legal) break;
    duration = Math.min(maximumDuration, duration * 1.09 + 0.015);
  }
  // The whole perfect gate has zero scatter, including overcharged strokes.
  const perfect = shot.assessment?.perfectTolerance ?? PERFECT_WINDOW;
  const timingScale = shot.assessment?.goodTolerance ?? 0.145;
  const miss =
    (Math.sign(error) * Math.max(0, Math.abs(error) - perfect)) /
    Math.max(0.02, timingScale - perfect);
  if (miss !== 0) {
    flight.velocity.x +=
      lateralSign *
        miss *
        (shot.assessment ? 0.18 + shot.power * 0.18 : 0.35 + shot.power * 0.7) +
      lateralSign * Math.sign(miss) * shot.overcharge * Math.abs(miss) * 0.35;
    flight.velocity.y +=
      miss * (shot.assessment ? 0.34 : 0.9) +
      incomingSpin * 0.18 * Math.abs(miss);
    flight.velocity.y += shot.overcharge * Math.abs(miss) * 0.35;
    flight.velocity.z *= 1 + Math.abs(miss) * shot.overcharge * 0.16;
  }
  const stretch = shot.positioning ?? 0;
  flight.velocity.x +=
    Math.sign(origin.x - shot.aim.x || shot.aim.yaw || lateralSign) *
    stretch *
    0.13;
  flight.velocity.y -= stretch * 0.1;
  const nominalFace =
    shot.spin === "topspin" ? -0.38 : shot.spin === "backspin" ? 0.48 : -0.08;
  flight.velocity.y += ((shot.paddleAngle ?? nominalFace) - nominalFace) * 0.35;
  flight.velocity.x += (shot.incomingVelocity?.x ?? 0) * 0.025 * Math.abs(miss);
  flight.velocity.x += (shot.paddleVelocity?.x ?? 0) * stretch * 0.02;
  return flight;
}
export interface Prediction {
  x: number;
  z: number;
  net: boolean;
  legal: boolean;
}
export function predictLanding(flight: Flight): Prediction {
  const f: Flight = {
    position: { ...flight.position },
    velocity: { ...flight.velocity },
    spin: flight.spin,
    sideSpin: flight.sideSpin ?? 0,
  };
  let net = false;
  for (let i = 0; i < 600; i++) {
    const old = { ...f.position };
    integrateFlight(f, 1 / 240);
    if (netContact(old, f.position)) net = true;
    if (old.y >= SURFACE && f.position.y <= SURFACE && f.velocity.y < 0) {
      const t = (old.y - SURFACE) / (old.y - f.position.y);
      const x = old.x + (f.position.x - old.x) * t,
        z = old.z + (f.position.z - old.z) * t;
      return {
        x,
        z,
        net,
        legal:
          !net &&
          Math.abs(x) <= TABLE.width / 2 &&
          Math.abs(z) <= TABLE.length / 2 &&
          z * flight.position.z < 0,
      };
    }
  }
  return { x: f.position.x, z: f.position.z, net, legal: false };
}

/** Predict the strike-plane crossing including a spin-dependent table bounce. */
export function predictContact(
  flight: Flight,
  plane: number,
  allowedBounces = 1,
  requiredBounces = 0,
): {
  position: V3;
  after: number;
  velocity: V3;
  spin: number;
  sideSpin: number;
} | null {
  const f: Flight = {
    position: { ...flight.position },
    velocity: { ...flight.velocity },
    spin: flight.spin,
    sideSpin: flight.sideSpin ?? 0,
  };
  if ((plane - f.position.z) * f.velocity.z < 0) {
    const t = (plane - f.position.z) / f.velocity.z;
    return t > -0.2
      ? {
          position: { ...f.position },
          after: t,
          velocity: { ...f.velocity },
          spin: f.spin,
          sideSpin: f.sideSpin ?? 0,
        }
      : null;
  }
  for (let i = 0; i < 600; i++) {
    const old = { ...f.position };
    integrateFlight(f, 1 / 240);
    if (
      old.y >= SURFACE &&
      f.position.y < SURFACE &&
      f.velocity.y < 0 &&
      Math.abs(f.position.x) <= TABLE.width / 2 &&
      Math.abs(f.position.z) <= TABLE.length / 2
    ) {
      if (allowedBounces-- <= 0) return null;
      requiredBounces = Math.max(0, requiredBounces - 1);
      f.position.y = SURFACE;
      bounceFlight(f);
    }
    if ((old.z - plane) * (f.position.z - plane) <= 0) {
      if (requiredBounces > 0) return null;
      const u = (plane - old.z) / (f.position.z - old.z);
      return {
        position: {
          x: old.x + (f.position.x - old.x) * u,
          y: old.y + (f.position.y - old.y) * u,
          z: plane,
        },
        after: (i + u) / 240,
        velocity: { ...f.velocity },
        spin: f.spin,
        sideSpin: f.sideSpin ?? 0,
      };
    }
    if (f.position.y < 0) return null;
  }
  return null;
}

/** Two-bounce serve forecast, using the live table collision response. */
export function predictServeLanding(flight: Flight): Prediction {
  const f: Flight = {
    position: { ...flight.position },
    velocity: { ...flight.velocity },
    spin: flight.spin,
    sideSpin: flight.sideSpin ?? 0,
  };
  let bounces = 0,
    net = false;
  for (let i = 0; i < 600; i++) {
    const old = { ...f.position };
    integrateFlight(f, 1 / 240);
    if (netContact(old, f.position)) net = true;
    if (old.y >= SURFACE && f.position.y <= SURFACE && f.velocity.y < 0) {
      const u = (old.y - SURFACE) / (old.y - f.position.y),
        x = old.x + (f.position.x - old.x) * u,
        z = old.z + (f.position.z - old.z) * u;
      if (bounces === 1)
        return {
          x,
          z,
          net,
          legal:
            !net &&
            z * flight.position.z < 0 &&
            Math.abs(x) < TABLE.width / 2 &&
            Math.abs(z) < TABLE.length / 2,
        };
      if (
        z * flight.position.z <= 0 ||
        Math.abs(x) > TABLE.width / 2 ||
        Math.abs(z) > TABLE.length / 2
      )
        return { x, z, net, legal: false };
      bounces++;
      f.position.y = SURFACE + (SURFACE - f.position.y) * 0.88;
      bounceFlight(f);
    }
  }
  return { x: f.position.x, z: f.position.z, net, legal: false };
}
/** Solve the serve's second bounce onto the same target, preserving the required own-side bounce. */
export function serveFlight(origin: V3, shot: Stroke, error: number): Flight {
  const target = aimTarget(origin, shot.aim),
    spin = spinValue(shot.spin, shot.power, timingQuality(error)),
    sideSpin = shot.sideSpin ?? 0;
  const direction = origin.z > 0 ? -1 : 1;
  let best: Flight = {
      position: { ...origin },
      velocity: { x: 0, y: 0, z: direction * 3.5 },
      spin,
      sideSpin: shot.sideSpin ?? 0,
    },
    bestError = Infinity;
  for (let level = 0; level < 46; level++) {
    const vy =
      level === 0 ? 0 : (level % 2 ? -1 : 1) * Math.ceil(level / 2) * 0.2;
    const f: Flight = {
      position: { ...origin },
      velocity: {
        x: (target.x - origin.x) * 0.65,
        y: vy,
        z: direction * (3.3 + shot.power * 0.7),
      },
      spin,
      sideSpin,
    };
    for (let iteration = 0; iteration < 12; iteration++) {
      const p = predictServeLanding(f),
        dx = target.x - p.x,
        dz = target.z - p.z;
      const distance = Math.hypot(dx, dz);
      if (p.legal && distance < bestError) {
        bestError = distance;
        best = structuredClone(f);
      }
      if (p.legal && distance < 0.002) break;
      const epsilon = 0.02;
      const a = predictServeLanding({
        ...f,
        velocity: { ...f.velocity, x: f.velocity.x + epsilon },
      });
      const b = predictServeLanding({
        ...f,
        velocity: { ...f.velocity, z: f.velocity.z + epsilon },
      });
      const xx = (a.x - p.x) / epsilon,
        xz = (b.x - p.x) / epsilon,
        zx = (a.z - p.z) / epsilon,
        zz = (b.z - p.z) / epsilon;
      const determinant = xx * zz - xz * zx;
      if (Math.abs(determinant) < 0.00001) break;
      f.velocity.x += clamp((dx * zz - dz * xz) / determinant, -1, 1);
      f.velocity.z += clamp((dz * xx - dx * zx) / determinant, -1, 1);
    }
    if (bestError < 0.002) break;
  }
  const miss =
    (Math.sign(error) * Math.max(0, Math.abs(error) - PERFECT_WINDOW)) /
    (0.145 - PERFECT_WINDOW);
  best.velocity.x += miss * 0.7;
  best.velocity.y += miss * 0.9;
  return best;
}
