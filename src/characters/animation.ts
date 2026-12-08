import { PADDLE_CONTACT } from "../core/config.ts";
import * as THREE from "three";
import { strokeMotion } from "../game/stroke-motion.ts";
import type { StrokeType } from "../game/contact";
import type { Spin } from "../game/stroke";
import { poseArm } from "./character.ts";
import type { Character } from "./character.ts";
const e = new THREE.Vector3(),
  w = new THREE.Vector3();
export function animateOpponent(
  c: Character,
  t: number,
  reduced: boolean,
  player: THREE.Vector3,
  spin: Spin = "flat",
  phase = 1,
  power = 0.5,
  type?: StrokeType,
  lateralSpeed = 0,
  depthSpeed = 0,
) {
  c.arms.right.shoulder.scale.setScalar(1);
  c.arms.right.wrist.scale.setScalar(1);
  const motion = strokeMotion(
    spin,
    phase,
    power,
    type === "backhand-drive",
    type,
  );
  proStance(c, motion);
  const breathe = reduced ? 0 : Math.sin(t * 1.9) * 0.004;
  c.root.position.y = -0.055 + breathe;
  c.root.rotation.z = 0;
  c.head.rotation.y = THREE.MathUtils.clamp(
    (player.x - c.root.position.x) * -0.16,
    -0.4,
    0.4,
  );
  c.torso.rotation.x += THREE.MathUtils.clamp(depthSpeed * 0.025, -0.04, 0.06);
  footwork(c, t, lateralSpeed, depthSpeed, motion.plant, reduced);
  c.root.rotation.z += THREE.MathUtils.clamp(
    lateralSpeed * 0.018,
    -0.035,
    0.035,
  );
  poseArm(
    c.arms.right,
    e.set(0.35, 1.05, -0.14),
    w.set(0.22 + motion.x, 1.17 + motion.y, -0.43 + motion.z),
    new THREE.Euler(motion.face, -0.28 + motion.twist, -0.12),
  );
  poseArm(
    c.arms.left,
    e.set(-0.29, 1.04, -0.11),
    w.set(-0.18, 1.12, -0.29),
    new THREE.Euler(-0.5, 0.3, 0.3),
  );
}
export function animatePlayer(
  c: Character,
  t: number,
  pitch: number,
  swing: number,
  reduced: boolean,
  spin: Spin = "flat",
  phase = 1,
  power = 0.5,
  holdingBall = true,
  type?: StrokeType,
  movement: { x: number; z: number; ax?: number; az?: number } = { x: 0, z: 0 },
) {
  c.arms.right.shoulder.scale.setScalar(1);
  c.arms.right.wrist.scale.setScalar(1);
  const motion = strokeMotion(
    spin,
    phase,
    power,
    type === "backhand-drive",
    type,
  );
  proStance(c, motion);
  footwork(c, t, movement.x, movement.z, motion.plant, reduced);
  c.torso.rotation.z = THREE.MathUtils.clamp(
    movement.x * 0.018 + (movement.ax ?? 0) * 0.0015,
    -0.05,
    0.05,
  );
  c.torso.rotation.x += THREE.MathUtils.clamp(
    -movement.z * 0.02 - (movement.az ?? 0) * 0.0018,
    -0.045,
    0.065,
  );
  const breath = reduced ? 0 : Math.sin(t * 1.8) * 0.003;
  const aim = THREE.MathUtils.clamp(pitch + 0.42, -0.55, 0.7) * 0.17;
  poseArm(
    c.arms.left,
    e.set(-0.36, 1.02, -0.21),
    holdingBall
      ? w.set(-0.29, 1.17 + breath + aim, -0.59)
      : w.set(-0.32 - motion.x * 0.35, 1.15 - motion.y * 0.22, -0.34),
    new THREE.Euler(holdingBall ? -1.12 : -0.35, -0.2, -0.18),
  );
  poseArm(
    c.arms.right,
    e.set(0.37, 1.04, -0.17),
    w.set(0.34 + motion.x, 0.92 + breath + aim + motion.y, -0.39 + motion.z),
    new THREE.Euler(motion.face, -0.35 + motion.twist, -0.11 + motion.x * 0.4),
  );
}

const contactWrist = new THREE.Vector3(),
  contactOffset = new THREE.Vector3(),
  contactRotation = new THREE.Euler(),
  contactQuaternion = new THREE.Quaternion();
/** Move the real wrist so the paddle face meets the ball in the body's local frame. */
export function trackPaddle(
  c: Character,
  ballLocal: THREE.Vector3,
  followThrough: number,
  spin: Spin = "flat",
  phase = 0,
  power = 0.5,
  type?: StrokeType,
  actualFace?: number,
) {
  const backhand = ballLocal.x < -0.1;
  const motion = strokeMotion(spin, phase, power, backhand, type);
  contactRotation.set(
    THREE.MathUtils.clamp(
      actualFace !== undefined
        ? THREE.MathUtils.lerp(
            actualFace,
            motion.face,
            THREE.MathUtils.smoothstep(phase, 0.15, 0.85),
          )
        : motion.face,
      -0.7,
      0.7,
    ),
    (backhand ? 0.3 : -0.24) + motion.twist + followThrough * 0.25,
    -0.08 + followThrough * 0.22,
  );
  contactQuaternion.setFromEuler(contactRotation);
  contactOffset
    .set(PADDLE_CONTACT.x, PADDLE_CONTACT.y, PADDLE_CONTACT.z)
    .applyQuaternion(contactQuaternion);
  contactWrist.copy(ballLocal).sub(contactOffset);
  contactWrist.x += motion.x;
  contactWrist.y += motion.y;
  contactWrist.z += motion.z;
  contactWrist.x += followThrough * 0.025;
  const recovery = THREE.MathUtils.smoothstep(phase, 0.48, 1);
  contactWrist.lerp(w.set(0.3, 1.06, -0.43), recovery);
  const crouch =
    Math.min(0.14, Math.max(0, 1.02 - ballLocal.y) * 0.65) * (1 - recovery);
  if (crouch > 0) {
    c.torso.position.y = -crouch;
    c.head.position.y = 1.51 - crouch;
    c.arms.left.shoulder.position.y -= crouch;
    c.arms.right.shoulder.position.y -= crouch;
    const bend = Math.acos(
      THREE.MathUtils.clamp((Math.cos(0.2) * 0.73 - crouch) / 0.73, 0.6, 1),
    );
    for (const leg of Object.values(c.legs)) {
      leg.hip.position.y -= crouch;
      leg.hip.rotation.x = -bend;
      leg.knee.rotation.x = 2 * bend;
      leg.ankle.rotation.x = -bend;
    }
  }
  // A small scapular reach finishes the stroke before the two fixed-length arm
  // segments are solved. Large unreachable targets still clamp; no limb scaling.
  const shoulder = c.arms.right.shoulder;
  contactOffset.copy(contactWrist).sub(shoulder.position);
  const distance = contactOffset.length();
  const extension = Math.min(
    0.08,
    Math.max(
      0,
      distance - c.arms.right.upperLength - c.arms.right.lowerLength + 0.001,
    ),
  );
  if (distance > 1e-9)
    shoulder.position.addScaledVector(contactOffset, extension / distance);
  poseArm(
    c.arms.right,
    e.set(backhand ? -0.02 : 0.37, 1.04, -0.17),
    contactWrist,
    contactRotation,
  );
}

type StrokePose = ReturnType<typeof strokeMotion>;
const footClocks = new WeakMap<Character, { at: number; phase: number }>();
/** Stride cadence follows distance travelled, not a perpetual idle sine wave. */
function footwork(
  c: Character,
  t: number,
  lateral: number,
  depth: number,
  plant: number,
  reduced: boolean,
) {
  let clock = footClocks.get(c);
  if (!clock || t < clock.at) {
    clock = { at: t, phase: 0 };
    footClocks.set(c, clock);
  }
  const dt = Math.max(0, Math.min(0.05, t - clock.at));
  clock.at = t;
  const speed = Math.hypot(lateral, depth);
  clock.phase += (speed * dt * Math.PI * 2) / 0.5;
  const amplitude = reduced ? 0 : Math.min(1, speed / 1.7) * (1 - plant * 0.8);
  const step = Math.sin(clock.phase) * amplitude;
  const lateralShare = lateral / (speed || 1),
    depthShare = depth / (speed || 1);
  for (const [name, side] of [
    ["left", -1],
    ["right", 1],
  ] as const) {
    const leg = c.legs[name];
    leg.hip.rotation.x += step * side * depthShare * 0.14;
    leg.hip.rotation.z += step * side * lateralShare * 0.1;
    leg.knee.rotation.x += Math.max(0, step * side) * 0.16;
    leg.ankle.rotation.x -= Math.max(0, step * side) * 0.08;
  }
}
function proStance(c: Character, motion: StrokePose) {
  c.torso.position.y = 0;
  c.head.position.y = 1.51;
  c.torso.rotation.y = motion.shoulderTurn;
  c.torso.rotation.x = 0.1 + motion.load * 0.055;
  c.torso.position.x = motion.weight * 0.025;
  c.head.rotation.x = 0.06;
  const turn = motion.hipTurn;
  for (const [name, side] of [
    ["left", -1],
    ["right", 1],
  ] as const) {
    const leg = c.legs[name];
    leg.hip.position.set(
      side * 0.17 * Math.cos(turn),
      0.81,
      -side * 0.17 * Math.sin(turn),
    );
    leg.hip.rotation.set(
      -0.2 - motion.load * 0.06 + side * motion.weight * 0.035,
      turn,
      side * 0.17,
    );
    leg.knee.rotation.x =
      0.39 + motion.load * 0.1 - side * motion.weight * 0.06;
    leg.ankle.rotation.set(-0.18, turn * 0.3, 0);
    const shoulder = c.arms[name].shoulder;
    shoulder.position.set(
      side * 0.205 * Math.cos(motion.shoulderTurn),
      1.25,
      -side * 0.205 * Math.sin(motion.shoulderTurn),
    );
  }
}
