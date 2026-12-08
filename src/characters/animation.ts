import { POSE } from "./pose-config.ts";
import { PADDLE_CONTACT } from "../core/config.ts";
import * as THREE from "three";
import { strokeMotion } from "../game/stroke-motion.ts";
import type { StrokeType } from "../game/contact";
import type { Spin } from "../game/stroke";
import { poseArm, poseLeg } from "./character.ts";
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
  c.root.position.y = -0.055;
  c.root.rotation.z = 0;
  c.head.rotation.y = THREE.MathUtils.clamp(
    (player.x - c.root.position.x) * -0.16,
    -0.4,
    0.4,
  );
  c.torso.rotation.x += THREE.MathUtils.clamp(-depthSpeed * 0.025, -0.04, 0.06);
  footwork(c, t, lateralSpeed, depthSpeed, motion.plant, reduced);
  c.torso.rotation.z = THREE.MathUtils.clamp(
    lateralSpeed * 0.018,
    -0.035,
    0.035,
  );
  alignUpperBody(c);
  poseArm(
    c.arms.right,
    e.set(0.24, 1.03, -0.23),
    w.set(0.12 + motion.x, 1.03 + motion.y, -0.48 + motion.z),
    new THREE.Euler(motion.face, -0.28 + motion.twist, -0.12),
  );
  poseArm(
    c.arms.left,
    e.set(-0.22, 1.03, -0.18),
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
    movement.z * 0.02 + (movement.az ?? 0) * 0.0018,
    -0.045,
    0.065,
  );
  alignUpperBody(c);
  const breath = 0;
  const aim = THREE.MathUtils.clamp(pitch + 0.42, -0.55, 0.7) * 0.17;
  poseArm(
    c.arms.left,
    e.set(-0.22, 1.01, -0.24),
    holdingBall
      ? w.set(-0.29, 1.17 + breath + aim, -0.59)
      : w.set(-0.23 - motion.x * 0.22, 1.02 - motion.y * 0.15, -0.47),
    new THREE.Euler(
      holdingBall ? -1.12 : -0.3,
      holdingBall ? -0.2 : -0.65,
      -0.08,
    ),
  );
  poseArm(
    c.arms.right,
    e.set(0.24, 1.03, -0.23),
    w.set(0.19 + motion.x, 1.13 + breath + aim + motion.y, -0.54 + motion.z),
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
    (backhand ? 0.3 : -0.24) + motion.twist + followThrough * 0.08,
    -0.08 + followThrough * 0.07,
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
  contactWrist.lerp(w.set(0.19, 1.13, -0.54), recovery);
  const crouch =
    Math.min(0.14, Math.max(0, 1.02 - ballLocal.y) * 0.65) * (1 - recovery);
  if (crouch > 0) {
    c.torso.position.y -= crouch;
    c.head.position.y -= crouch;
    c.arms.left.shoulder.position.y -= crouch;
    c.arms.right.shoulder.position.y -= crouch;
    for (const leg of Object.values(c.legs)) leg.hip.position.y -= crouch;
    plantFeet(c);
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
    e.set(backhand ? -0.02 : 0.24, 1.03, -0.23),
    contactWrist,
    contactRotation,
  );
}

type StrokePose = ReturnType<typeof strokeMotion>;
type FootClock = {
  at: number;
  phase: number;
  root: THREE.Vector3;
  anchors: THREE.Vector3[];
  feet: THREE.Vector3[];
  swinging: boolean[];
};
const footClocks = new WeakMap<Character, FootClock>();
const footTargets = new WeakMap<Character, THREE.Vector3[]>();
const desiredFoot = new THREE.Vector3(),
  localFoot = new THREE.Vector3();
const kneeHint = new THREE.Vector3(),
  upperPoint = new THREE.Vector3();
/** One foot supports the body while the other travels to its next floor contact. */
function footwork(
  c: Character,
  t: number,
  lateral: number,
  depth: number,
  plant: number,
  reduced: boolean,
) {
  let clock = footClocks.get(c);
  if (!clock || t < clock.at || clock.root.distanceTo(c.root.position) > 0.8) {
    const feet = [-1, 1].map((side) =>
      c.root.localToWorld(
        new THREE.Vector3(
          side * POSE.stanceHalfWidth,
          POSE.soleToAnkle - c.root.position.y,
          side > 0 ? POSE.rearFoot : POSE.leadFoot,
        ),
      ),
    );
    clock = {
      at: t,
      phase: 0,
      root: c.root.position.clone(),
      anchors: feet.map((v) => v.clone()),
      feet,
      swinging: [false, false],
    };
    footClocks.set(c, clock);
  }
  const dt = Math.max(0, Math.min(0.05, t - clock.at));
  clock.at = t;
  clock.root.copy(c.root.position);
  const speed = Math.hypot(lateral, depth);
  const sink = Math.min(0.06, speed * 0.025);
  c.torso.position.y -= sink;
  for (const leg of Object.values(c.legs)) leg.hip.position.y -= sink;
  clock.phase += (speed * dt * Math.PI * 2) / 0.65;
  const amplitude = reduced ? 0 : Math.min(1, speed / 1.7) * (1 - plant * 0.8);
  for (const [i, side] of [-1, 1].entries()) {
    desiredFoot.set(
      side * POSE.stanceHalfWidth,
      POSE.soleToAnkle - c.root.position.y,
      side > 0 ? POSE.rearFoot : POSE.leadFoot,
    );
    c.root.localToWorld(desiredFoot);
    const phase = (clock.phase + (side < 0 ? Math.PI : 0)) % (Math.PI * 2);
    const swing = phase < Math.PI && speed > 0.03;
    if (swing) {
      const u = phase / Math.PI,
        blend = u * u * (3 - 2 * u);
      clock.feet[i].copy(clock.anchors[i]).lerp(desiredFoot, blend);
      clock.feet[i].y =
        POSE.soleToAnkle + Math.sin(Math.PI * u) * 0.025 * amplitude;
    } else {
      if (clock.swinging[i]) clock.anchors[i].copy(clock.feet[i]);
      clock.feet[i].copy(clock.anchors[i]);
      clock.feet[i].y = POSE.soleToAnkle;
    }
    // Reset a foot after a large reposition rather than dragging a stale anchor.
    if (clock.feet[i].distanceTo(desiredFoot) > 0.34) {
      clock.feet[i].copy(desiredFoot);
      clock.anchors[i].copy(desiredFoot);
    }
    clock.swinging[i] = swing;
  }
  footTargets.set(c, clock.feet);
  plantFeet(c);
}
function plantFeet(c: Character) {
  const targets = footTargets.get(c);
  if (!targets) return;
  for (const [i, name] of (["left", "right"] as const).entries()) {
    const side = i === 0 ? -1 : 1;
    c.root.worldToLocal(localFoot.copy(targets[i]));
    // A long reach may require a repositioned foot, never a stretched leg or a
    // shoe suspended above the floor by an unreachable IK target.
    const hip = c.legs[name].hip.position;
    const dx = localFoot.x - hip.x,
      dz = localFoot.z - hip.z;
    const horizontal = Math.hypot(dx, dz),
      vertical = hip.y - localFoot.y;
    const maximum = Math.sqrt(
      Math.max(0, (POSE.upperLeg + POSE.lowerLeg - 0.001) ** 2 - vertical ** 2),
    );
    if (horizontal > maximum && horizontal > 0) {
      localFoot.x = hip.x + (dx * maximum) / horizontal;
      localFoot.z = hip.z + (dz * maximum) / horizontal;
    }
    poseLeg(
      c.legs[name],
      localFoot,
      kneeHint.set(side * 0.16, 0.44, -0.26),
      side * 0.07,
    );
    c.legs[name].shadow.position.y = 0.002 - c.root.position.y;
    c.legs[name].shadow.material.uniforms.opacity.value =
      0.5 - Math.max(0, targets[i].y - POSE.soleToAnkle) * 5;
  }
}
function alignUpperBody(c: Character) {
  for (const [name, side] of [
    ["left", -1],
    ["right", 1],
  ] as const) {
    upperPoint
      .set(side * 0.205, POSE.shoulder - POSE.waist, 0)
      .applyEuler(c.torso.rotation)
      .add(c.torso.position);
    c.arms[name].shoulder.position.copy(upperPoint);
  }
  upperPoint
    .set(0, POSE.head - POSE.waist, -0.016)
    .applyEuler(c.torso.rotation)
    .add(c.torso.position);
  c.head.position.copy(upperPoint);
}
function proStance(c: Character, motion: StrokePose) {
  c.torso.position.set(motion.weight * 0.025, POSE.waist, 0);
  c.torso.rotation.set(
    POSE.readyLean - motion.load * 0.035,
    motion.shoulderTurn,
    0,
  );
  c.head.rotation.x = 0.06;
  const turn = motion.hipTurn;
  for (const [name, side] of [
    ["left", -1],
    ["right", 1],
  ] as const) {
    c.legs[name].hip.position.set(
      side * POSE.hipHalfWidth * Math.cos(turn),
      POSE.hip,
      -side * POSE.hipHalfWidth * Math.sin(turn),
    );
  }
  alignUpperBody(c);
}
