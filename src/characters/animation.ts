import * as THREE from "three";
import { strokeMotion } from "../game/stroke-motion";
import type { StrokeType } from "../game/contact";
import type { Spin } from "../game/stroke";
import { poseArm } from "./character";
import type { Character } from "./character";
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
  proStance(c, motion.twist, motion.load, reduced);
  const breathe = reduced ? 0 : Math.sin(t * 1.9) * 0.004;
  c.root.position.y = -0.055 + breathe;
  c.root.rotation.z = reduced ? 0 : Math.sin(t * 0.7) * 0.012;
  c.head.rotation.y = THREE.MathUtils.clamp(
    (player.x - c.root.position.x) * -0.16,
    -0.4,
    0.4,
  );
  c.torso.rotation.x =
    0.1 + THREE.MathUtils.clamp(depthSpeed * 0.025, -0.04, 0.06);
  const step = reduced
    ? 0
    : Math.sin(t * 15) *
      Math.min(1, Math.hypot(lateralSpeed, depthSpeed) / 1.5);
  c.legs.left.hip.rotation.x += step * 0.12;
  c.legs.right.hip.rotation.x -= step * 0.12;
  c.legs.left.knee.rotation.x += Math.max(0, step) * 0.1;
  c.legs.right.knee.rotation.x += Math.max(0, -step) * 0.1;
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
  proStance(c, motion.twist * 0.6, motion.load, reduced);
  const step = reduced
    ? 0
    : Math.sin(t * 14) * Math.min(1, Math.hypot(movement.x, movement.z) / 2);
  c.legs.left.hip.rotation.x += step * 0.11;
  c.legs.right.hip.rotation.x -= step * 0.11;
  c.legs.left.knee.rotation.x += Math.max(0, step) * 0.08;
  c.legs.right.knee.rotation.x += Math.max(0, -step) * 0.08;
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
  contactOffset.set(0, 0.205, 0.004).applyQuaternion(contactQuaternion);
  contactWrist.copy(ballLocal).sub(contactOffset);
  contactWrist.x += motion.x;
  contactWrist.y += motion.y;
  contactWrist.z += motion.z;
  contactWrist.x += followThrough * 0.025;
  const recovery = THREE.MathUtils.smoothstep(phase, 0.48, 1);
  contactWrist.lerp(w.set(0.3, 1.06, -0.43), recovery);
  poseArm(
    c.arms.right,
    e.set(backhand ? -0.02 : 0.37, 1.04, -0.17),
    contactWrist,
    contactRotation,
  );
}

function proStance(
  c: Character,
  twist: number,
  load: number,
  reduced: boolean,
) {
  c.torso.rotation.y = twist;
  c.torso.rotation.x = 0.1 + load * 0.045;
  c.head.rotation.x = 0.06;
  for (const [name, side] of [
    ["left", -1],
    ["right", 1],
  ] as const) {
    const leg = c.legs[name];
    leg.hip.position.x = side * 0.17;
    leg.hip.rotation.z = side * 0.17;
    leg.hip.rotation.x = -0.2 - load * 0.06;
    leg.knee.rotation.x = 0.39 + load * 0.1;
    leg.ankle.rotation.x = -0.18;
  }
  c.arms.left.shoulder.position.y = 1.25;
  c.arms.right.shoulder.position.y = 1.25;
}
