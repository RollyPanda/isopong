import * as THREE from "three";
import { box, labelTexture } from "./geometry";
import { surfaceTexture } from "./surface-texture";
import { createTable } from "./table";
export function createArena(scene: THREE.Scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.add(createTable());
  const floor = new THREE.MeshStandardMaterial({
    color: 0x0e2345,
    roughness: 0.76,
    bumpMap: surfaceTexture(18, 24),
    bumpScale: 0.003,
    metalness: 0.09,
  });
  const wall = new THREE.MeshStandardMaterial({
    color: 0x0a1427,
    roughness: 0.83,
  });
  const panel = new THREE.MeshStandardMaterial({
    color: 0x0d1f3a,
    roughness: 0.6,
    metalness: 0.25,
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x050b15,
    roughness: 0.62,
    metalness: 0.45,
  });
  const line = new THREE.MeshStandardMaterial({
    color: 0x7196c8,
    roughness: 0.85,
  });
  const lightMat = new THREE.MeshBasicMaterial({
    color: 0xc9e6ff,
    toneMapped: false,
  });
  const accent = new THREE.MeshBasicMaterial({
    color: 0x096dff,
    toneMapped: false,
  });
  box(group, [15, 0.1, 20], [0, -0.06, 0], floor);
  // Court markings and low competition barriers.
  for (const x of [-1, 1]) {
    box(group, [0.025, 0.001, 8], [x * 2.55, 0.001, 0], line);
    box(group, [0.09, 0.88, 11], [x * 4, 0.44, 0], panel, true);
    box(group, [0.1, 0.022, 11], [x * 4, 0.89, 0], black);
    for (let z = -4; z <= 4; z += 2) {
      box(group, [0.013, 0.58, 1.5], [x * 3.947, 0.53, z], panel);
      box(group, [0.016, 0.018, 1.05], [x * 3.94, 0.84, z], accent);
    }
    box(group, [0.22, 5, 20], [x * 7, 2.5, 0], wall);
    for (let z = -7; z <= 7; z += 3.5) {
      box(group, [0.35, 4.5, 0.28], [x * 6.7, 2.25, z], black);
      box(group, [0.75, 0.2, 3], [x * 5.9, 1.25, z], panel);
    }
  }
  for (const z of [-1, 1]) {
    box(group, [5.12, 0.001, 0.025], [0, 0.002, z * 4], line);
    box(group, [8, 0.88, 0.09], [0, 0.44, z * 5.5], panel);
    box(group, [8, 0.025, 0.1], [0, 0.89, z * 5.5], black);
    box(group, [14, 5, 0.25], [0, 2.5, z * 8], wall);
  }
  for (let x = -6; x <= 6; x += 2) {
    box(group, [1.92, 1.15, 0.1], [x, 1.6, -7.82], panel);
    box(group, [0.035, 2.9, 0.06], [x, 1.45, -7.7], black);
  }
  box(group, [14, 0.15, 19], [0, 4.8, 0], black);
  for (const x of [-3, 0, 3])
    for (const z of [-4, 0, 4]) {
      box(group, [1.55, 0.075, 0.36], [x, 3.2, z], black);
      box(group, [1.43, 0.009, 0.27], [x, 3.155, z], lightMat);
    }
  // Suspended banners anchor the opponent and repeat the arena identity.
  for (const x of [-3.65, 3.65]) {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 2.35),
      new THREE.MeshStandardMaterial({
        map: labelTexture("RALLY", "TABLE TENNIS CLUB"),
        roughness: 0.9,
      }),
    );
    banner.position.set(x, 2.6, -5.43);
    group.add(banner);
    box(group, [1.3, 0.04, 0.06], [x, 3.79, -5.43], black);
  }
  for (const x of [-2.75, 2.75]) {
    box(group, [1.2, 0.02, 0.016], [x, 0.84, -5.44], accent);
  }
  // Vertical aisle lights establish scale without postprocessing or bloom.
  for (const x of [-2.2, 2.2]) {
    box(group, [0.065, 2.4, 0.04], [x, 1.55, -7.65], black);
    box(group, [0.018, 2.25, 0.045], [x, 1.55, -7.62], accent);
  }
  const hemi = new THREE.HemisphereLight(0xc1d6ff, 0x233957, 2.4);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xd9e9ff, 3.5);
  key.position.set(1.5, 6, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.normalBias = 0.015;
  key.shadow.bias = -0.00015;
  key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x528aff, 2);
  rim.position.set(0, 3, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xa0d5ee, 0.85);
  fill.position.set(-4, 2.8, -1);
  scene.add(fill);
  const blueLight = new THREE.PointLight(0x1262ff, 7, 9, 2);
  blueLight.position.set(0, 1.9, -3.5);
  scene.add(blueLight);
  // Transparent grounding discs provide inexpensive soft contact occlusion.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const cx = c.getContext("2d")!;
  const g = cx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "rgba(0,5,18,.65)");
  g.addColorStop(1, "rgba(0,5,18,0)");
  cx.fillStyle = g;
  cx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 3.9),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  group.add(shadow);
  return { group, key };
}
