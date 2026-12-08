import { POSE } from "./pose-config.ts";
import { solveArm } from "./ik.ts";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createGhostMaterial } from "./material.ts";
const down = new THREE.Vector3(0, -1, 0);
const sphereGeometry = new THREE.SphereGeometry(1, 24, 20);
function ellipsoid(
  parent: THREE.Object3D,
  material: THREE.Material,
  scale: number[],
  pos: number[] = [0, 0, 0],
) {
  const m = new THREE.Mesh(sphereGeometry, material);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.position.set(pos[0], pos[1], pos[2]);
  m.renderOrder = 2;
  parent.add(m);
  return m;
}
function tapered(
  parent: THREE.Object3D,
  mat: THREE.Material,
  length: number,
  radii: number[],
  depth = 1,
) {
  const points = radii.map(
    (r, i) => new THREE.Vector2(r, -length + (length * i) / (radii.length - 1)),
  );
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 24), mat);
  mesh.scale.z = depth;
  mesh.renderOrder = 2;
  parent.add(mesh);
  return mesh;
}
/** Bake static anatomy in the bone frame; retain every animated bone and its pivot. */
function batchRigidSurfaces(root: THREE.Group, flatten = false) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const surfaces: THREE.Mesh[] = [];
  if (flatten)
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) surfaces.push(o);
    });
  else
    for (const child of root.children)
      if (child instanceof THREE.Mesh) surfaces.push(child);
  if (surfaces.length < 2) return;
  const parts = surfaces.map((mesh) =>
    mesh.geometry
      .clone()
      .applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld),
      ),
  );
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!geometry) throw new Error("Incompatible character surface geometry");
  const combined = new THREE.Mesh(geometry, surfaces[0].material);
  combined.renderOrder = 2;
  combined.name = flatten ? "Rigid hand anatomy" : "Rigid bone anatomy";
  if (flatten) root.clear();
  else for (const mesh of surfaces) mesh.removeFromParent();
  root.add(combined);
}
export interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  hand: THREE.Group;
  upperLength: number;
  lowerLength: number;
}
export interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
  shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
}
export interface Character {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: { left: Arm; right: Arm };
  legs: { left: Leg; right: Leg };
  material: THREE.ShaderMaterial;
  firstPerson: boolean;
}
function hand(
  parent: THREE.Object3D,
  mat: THREE.Material,
  side: number,
  grip: boolean,
) {
  const root = new THREE.Group();
  parent.add(root);
  if (grip) {
    // Shakehand grip: three relaxed handle fingers, an extended index on the
    // back face, and a thumb on the opposite face below the hitting area.
    ellipsoid(root, mat, [0.031, 0.05, 0.023], [0.025, 0.05, -0.006]);
    const up = new THREE.Vector3(0, 1, 0);
    const makeFinger = (points: THREE.Vector3[], radius: number) => {
      let parentJoint: THREE.Object3D = root;
      let previousRotation = new THREE.Quaternion();
      let previousLength = 0;
      for (let j = 0; j < points.length - 1; j++) {
        const delta = new THREE.Vector3().subVectors(points[j + 1], points[j]);
        const length = delta.length();
        const rotation = new THREE.Quaternion().setFromUnitVectors(
          up,
          delta.normalize(),
        );
        const joint = new THREE.Group();
        if (j === 0) joint.position.copy(points[0]);
        else joint.position.y = previousLength;
        joint.quaternion.copy(previousRotation).invert().multiply(rotation);
        parentJoint.add(joint);
        const segment = new THREE.Mesh(
          new THREE.CapsuleGeometry(
            radius,
            Math.max(0.001, length - radius),
            5,
            12,
          ),
          mat,
        );
        segment.position.y = length / 2;
        segment.renderOrder = 2;
        joint.add(segment);
        parentJoint = joint;
        previousRotation = rotation;
        previousLength = length;
      }
    };
    for (let i = 0; i < 3; i++) {
      const y = 0.023 + i * 0.022;
      makeFinger(
        [
          new THREE.Vector3(0.046, y, -0.002),
          new THREE.Vector3(0.03, y, 0.023),
          new THREE.Vector3(0.003, y, 0.027),
          new THREE.Vector3(-0.021, y, 0.018),
          new THREE.Vector3(-0.023, y, 0.002),
        ],
        i === 0 ? 0.008 : 0.009,
      );
    }
    // The index lies across the lower back of the blade, leaving the sweet spot free.
    makeFinger(
      [
        new THREE.Vector3(0.042, 0.082, -0.004),
        new THREE.Vector3(0.035, 0.119, -0.018),
        new THREE.Vector3(0.007, 0.143, -0.02),
        new THREE.Vector3(-0.026, 0.15, -0.018),
      ],
      0.009,
    );
    makeFinger(
      [
        new THREE.Vector3(0.021, 0.018, -0.006),
        new THREE.Vector3(-0.027, 0.052, 0.004),
        new THREE.Vector3(-0.026, 0.098, 0.019),
        new THREE.Vector3(-0.007, 0.126, 0.02),
      ],
      0.011,
    );
    ellipsoid(root, mat, [0.022, 0.025, 0.018], [0.021, 0.095, -0.003]);
    batchRigidSurfaces(root, true);
    return root;
  }
  ellipsoid(root, mat, [0.043, 0.058, 0.021], [0, 0.04, 0]);
  const fingerLengths = [0.063, 0.079, 0.085, 0.077];
  for (let i = 0; i < 4; i++) {
    const joint = new THREE.Group();
    joint.position.set((i - 1.5) * 0.02, 0.079, 0);
    root.add(joint);
    const len = fingerLengths[i];
    const radius = i === 0 ? 0.008 : 0.009;
    let current = joint;
    for (let j = 0; j < 3; j++) {
      const seg = new THREE.Group();
      if (j > 0) seg.position.y = len / 3;
      current.add(seg);
      seg.rotation.x = j === 0 ? 0.22 : 0.32;
      const m = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, len / 3 - radius * 1.1, 4, 10),
        mat,
      );
      m.position.y = len / 6;
      m.renderOrder = 2;
      seg.add(m);
      current = seg;
    }
  }
  const thumb = new THREE.Group();
  thumb.position.set(side * 0.038, 0.022, 0);
  thumb.rotation.z = -side * 0.65;
  thumb.rotation.x = 0.22;
  root.add(thumb);
  const tm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.013, 0.041, 5, 12),
    mat,
  );
  tm.position.y = 0.02;
  tm.renderOrder = 2;
  thumb.add(tm);
  ellipsoid(root, mat, [0.029, 0.036, 0.022], [side * 0.025, 0.01, 0]);
  batchRigidSurfaces(root, true);
  return root;
}
function arm(
  parent: THREE.Object3D,
  mat: THREE.Material,
  side: number,
  grip: boolean,
): Arm {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.205, 1.285, 0);
  parent.add(shoulder);
  ellipsoid(shoulder, mat, [0.081, 0.09, 0.078], [0, -0.025, 0]);
  const upperLength = 0.325,
    lowerLength = 0.3;
  tapered(
    shoulder,
    mat,
    upperLength,
    [0.042, 0.046, 0.06, 0.069, 0.068, 0.053, 0.022],
    0.95,
  );
  const elbow = new THREE.Group();
  elbow.position.y = -upperLength;
  shoulder.add(elbow);
  ellipsoid(elbow, mat, [0.043, 0.046, 0.044]);
  tapered(
    elbow,
    mat,
    lowerLength,
    [0.026, 0.029, 0.034, 0.046, 0.054, 0.048, 0.027],
    0.94,
  );
  const wrist = new THREE.Group();
  wrist.position.y = -lowerLength;
  elbow.add(wrist);
  ellipsoid(wrist, mat, [0.028, 0.032, 0.027]);
  const h = hand(wrist, mat, side, grip);
  return { shoulder, elbow, wrist, hand: h, upperLength, lowerLength };
}
function leg(parent: THREE.Object3D, mat: THREE.Material, side: number): Leg {
  const hip = new THREE.Group();
  hip.position.set(side * 0.105, 0.81, 0.015);
  parent.add(hip);
  ellipsoid(hip, mat, [0.097, 0.12, 0.096]);
  tapered(
    hip,
    mat,
    0.37,
    [0.048, 0.058, 0.076, 0.093, 0.095, 0.08, 0.035],
    1.08,
  );
  const knee = new THREE.Group();
  knee.position.y = -0.37;
  hip.add(knee);
  ellipsoid(knee, mat, [0.053, 0.059, 0.056]);
  tapered(knee, mat, 0.36, [0.033, 0.037, 0.043, 0.06, 0.066, 0.052, 0.029]);
  const ankle = new THREE.Group();
  ankle.position.y = -0.36;
  knee.add(ankle);
  ellipsoid(ankle, mat, [0.04, 0.045, 0.04]);
  ellipsoid(ankle, mat, [0.052, 0.036, 0.115], [0, -0.018, -0.062]);
  hip.rotation.x = -0.15;
  knee.rotation.x = 0.28;
  ankle.rotation.x = -0.13;
  hip.rotation.z = side * 0.12;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.19),
    new THREE.ShaderMaterial({
      uniforms: { opacity: { value: 0.45 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 uvShadow;void main(){uvShadow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 uvShadow;uniform float opacity;void main(){float a=1.-smoothstep(.1,.5,length(uvShadow-.5));gl_FragColor=vec4(.015,.025,.04,a*opacity);}`,
    }),
  );
  shadow.name = "Foot contact shadow";
  shadow.userData.contactShadow = true;
  shadow.rotation.x = -Math.PI / 2;
  parent.add(shadow);
  return { hip, knee, ankle, shadow };
}
export function createCharacter(firstPerson = false): Character {
  const material = createGhostMaterial(firstPerson);
  const root = new THREE.Group();
  root.name = firstPerson
    ? "Player articulated body"
    : "Opponent articulated body";
  const torso = new THREE.Group();
  torso.position.y = POSE.waist;
  root.add(torso);
  // A continuous lathed torso, compressed front-to-back, carries chest, waist and hips.
  const profile = [
    [0.125, 0.8],
    [0.155, 0.86],
    [0.142, 0.96],
    [0.143, 1.07],
    [0.19, 1.2],
    [0.205, 1.27],
    [0.18, 1.31],
    [0.1, 1.34],
    [0.06, 1.35],
  ].map(([r, y]) => new THREE.Vector2(r, y - POSE.waist));
  const chest = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), material);
  chest.scale.z = 0.63;
  chest.renderOrder = 2;
  torso.add(chest);
  ellipsoid(torso, material, [0.15, 0.1, 0.1], [0, 0.835 - POSE.waist, 0.018]);
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.043, 0.055, 0.1, 20),
    material,
  );
  neck.position.y = 1.38 - POSE.waist;
  neck.renderOrder = 2;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 1.51, -0.016);
  root.add(head);
  ellipsoid(head, material, [0.088, 0.118, 0.095]);
  ellipsoid(head, material, [0.063, 0.066, 0.071], [0, -0.061, -0.018]);
  for (const s of [-1, 1])
    ellipsoid(head, material, [0.015, 0.029, 0.02], [s * 0.093, -0.015, 0]);
  if (firstPerson) head.visible = false;
  const arms = {
    left: arm(root, material, -1, false),
    right: arm(root, material, 1, true),
  };
  const legs = { left: leg(root, material, -1), right: leg(root, material, 1) };
  for (const group of [
    torso,
    head,
    ...Object.values(arms).flatMap((a) => [a.shoulder, a.elbow]),
    ...Object.values(legs).flatMap((l) => [l.hip, l.knee, l.ankle]),
  ])
    batchRigidSurfaces(group);
  // Write the nearest body surface once before translucent shading. This prevents
  // stacked Fresnel rings where procedural anatomical surfaces intersect.
  const depthMaterial = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
  });
  const surfaces: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && !object.userData.contactShadow)
      surfaces.push(object);
  });
  for (const surface of surfaces) {
    const depth = new THREE.Mesh(surface.geometry, depthMaterial);
    depth.renderOrder = 1;
    surface.add(depth);
  }
  return { root, torso, head, arms, legs, material, firstPerson };
}
const qUpper = new THREE.Quaternion(),
  qLower = new THREE.Quaternion(),
  handQ = new THREE.Quaternion();
const direction = new THREE.Vector3(),
  bend = new THREE.Vector3(),
  solvedElbow = new THREE.Vector3(),
  v = new THREE.Vector3();
/** Set an arm from body-local landmarks. The elbow and wrist retain real parent transforms. */
export function poseArm(
  arm: Arm,
  elbow: THREE.Vector3,
  wrist: THREE.Vector3,
  handRotation: THREE.Euler,
) {
  const solution = solveArm(
    arm.shoulder.position,
    wrist,
    elbow,
    arm.upperLength,
    arm.lowerLength,
  );
  solvedElbow.set(solution.elbow.x, solution.elbow.y, solution.elbow.z);
  const solvedWrist = new THREE.Vector3(
    solution.wrist.x,
    solution.wrist.y,
    solution.wrist.z,
  );
  qUpper.setFromUnitVectors(
    down,
    v.copy(solvedElbow).sub(arm.shoulder.position).normalize(),
  );
  qLower.setFromUnitVectors(
    down,
    v.copy(solvedWrist).sub(solvedElbow).normalize(),
  );
  arm.shoulder.quaternion.copy(qUpper);
  arm.elbow.quaternion.copy(qUpper).invert().multiply(qLower);
  arm.wrist.quaternion
    .copy(qLower)
    .invert()
    .multiply(handQ.setFromEuler(handRotation));
}

const legDown = new THREE.Vector3(0, -1, 0),
  legA = new THREE.Vector3(),
  legB = new THREE.Vector3();
const legUpper = new THREE.Quaternion(),
  legLower = new THREE.Quaternion(),
  footOrientation = new THREE.Quaternion();
/** Plant a fixed-length leg at an ankle target; keep the sole level as the knee bends. */
export function poseLeg(
  leg: Leg,
  target: THREE.Vector3,
  kneeHint: THREE.Vector3,
  yaw: number,
) {
  const solution = solveArm(
    leg.hip.position,
    target,
    kneeHint,
    POSE.upperLeg,
    POSE.lowerLeg,
  );
  legA
    .set(solution.elbow.x, solution.elbow.y, solution.elbow.z)
    .sub(leg.hip.position)
    .normalize();
  legB
    .set(
      solution.wrist.x - solution.elbow.x,
      solution.wrist.y - solution.elbow.y,
      solution.wrist.z - solution.elbow.z,
    )
    .normalize();
  legUpper.setFromUnitVectors(legDown, legA);
  legLower.setFromUnitVectors(legDown, legB);
  leg.hip.quaternion.copy(legUpper);
  leg.knee.quaternion.copy(legUpper).invert().multiply(legLower);
  footOrientation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  leg.ankle.quaternion.copy(legLower).invert().multiply(footOrientation);
  leg.shadow.position.set(target.x, 0.002, target.z - 0.04);
  leg.shadow.material.uniforms.opacity.value = Math.max(
    0.12,
    0.5 - Math.max(0, target.y - POSE.soleToAnkle) * 3,
  );
}
