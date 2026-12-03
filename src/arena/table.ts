import * as THREE from "three";
import { surfaceTexture } from "./surface-texture";
import { TABLE } from "../core/config";
import { box, cylinderBetween } from "./geometry";
export function createTable() {
  const root = new THREE.Group();
  root.name = "Regulation table";
  const blue = new THREE.MeshStandardMaterial({
    color: 0x103985,
    roughness: 0.7,
    bumpMap: surfaceTexture(5, 9),
    bumpScale: 0.0007,
    metalness: 0.04,
  });
  const frame = new THREE.MeshStandardMaterial({
    color: 0x101d32,
    roughness: 0.42,
    metalness: 0.55,
  });
  const white = new THREE.MeshStandardMaterial({
    color: 0xe8f3ff,
    roughness: 0.48,
  });
  const { width: w, length: l, height: h, thickness: t, netHeight: n } = TABLE;
  box(root, [w, t, l], [0, h - t / 2, 0], blue, true);
  for (const x of [-1, 1])
    box(root, [0.018, 0.002, l], [x * (w / 2 - 0.009), h + 0.001, 0], white);
  for (const z of [-1, 1])
    box(root, [w, 0.002, 0.018], [0, h + 0.001, z * (l / 2 - 0.009)], white);
  box(root, [0.003, 0.002, l], [0, h + 0.002, 0], white);
  for (const z of [-1, 1]) {
    box(
      root,
      [w, 0.065, 0.025],
      [0, h - 0.055, z * (l / 2 - 0.025)],
      frame,
      true,
    );
    for (const x of [-1, 1]) {
      const xx = x * 0.56,
        zz = z * 0.93;
      box(root, [0.055, 0.66, 0.055], [xx, 0.335, zz], frame, true);
      box(root, [0.15, 0.025, 0.14], [xx, 0.018, zz], frame);
      cylinderBetween(
        root,
        new THREE.Vector3(xx, 0.15, zz),
        new THREE.Vector3(xx, 0.69, z * 0.35),
        0.014,
        frame,
      );
    }
    box(root, [1.18, 0.035, 0.035], [0, 0.28, z * 0.93], frame);
  }
  const netCanvas = document.createElement("canvas");
  netCanvas.width = 64;
  netCanvas.height = 64;
  const ctx = netCanvas.getContext("2d")!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.strokeStyle = "#091222";
  ctx.lineWidth = 5;
  ctx.strokeRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(netCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(94, 9);
  tex.anisotropy = 8;
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.12, n),
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.95,
    }),
  );
  net.position.set(0, h + n / 2, 0);
  root.add(net);
  box(root, [w + 0.16, 0.008, 0.009], [0, h + n, 0], white);
  box(root, [w + 0.16, 0.006, 0.008], [0, h + 0.005, 0], frame);
  for (const x of [-1, 1]) {
    box(
      root,
      [0.024, n + 0.05, 0.034],
      [x * (w / 2 + 0.065), h + n / 2 - 0.012, 0],
      frame,
      true,
    );
    box(
      root,
      [0.065, 0.025, 0.095],
      [x * (w / 2 + 0.045), h - 0.027, 0],
      frame,
    );
  }
  return root;
}
