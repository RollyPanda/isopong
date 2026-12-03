import { surfaceTexture } from "../arena/surface-texture";
import * as THREE from "three";
export function createPaddle() {
  const root = new THREE.Group();
  root.name = "Layered table tennis paddle";
  const wood = new THREE.MeshStandardMaterial({
    color: 0xc7a372,
    roughness: 0.63,
  });
  const red = new THREE.MeshStandardMaterial({
    color: 0xae1834,
    roughness: 0.87,
    bumpMap: surfaceTexture(3),
    bumpScale: 0.0002,
    metalness: 0.02,
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x10121b,
    roughness: 0.91,
  });
  const edge = new THREE.MeshStandardMaterial({
    color: 0xefe0bb,
    roughness: 0.69,
  });
  // Opaque oval blades, sandwiched plywood edges and contrasting rubber faces.
  for (const [radius, depth, z, mat] of [
    [0.084, 0.007, 0, wood],
    [0.085, 0.0015, 0.0045, edge],
    [0.085, 0.0015, -0.0045, edge],
    [0.083, 0.002, 0.006, red],
    [0.083, 0.002, -0.006, black],
  ] as const) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, depth, 64),
      mat,
    );
    m.rotation.x = Math.PI / 2;
    m.scale.z = 1.13;
    m.position.set(0, 0.205, z);
    m.castShadow = true;
    root.add(m);
  }
  const handleShape = new THREE.Shape();
  handleShape.moveTo(-0.014, 0);
  handleShape.bezierCurveTo(-0.019, 0.02, -0.012, 0.07, -0.013, 0.125);
  handleShape.lineTo(0.013, 0.125);
  handleShape.bezierCurveTo(0.012, 0.07, 0.019, 0.02, 0.014, 0);
  handleShape.closePath();
  const handle = new THREE.Mesh(
    new THREE.ExtrudeGeometry(handleShape, {
      depth: 0.023,
      bevelEnabled: true,
      bevelSize: 0.003,
      bevelThickness: 0.002,
      bevelSegments: 3,
      steps: 1,
    }),
    wood,
  );
  handle.position.z = -0.0115;
  root.add(handle);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.005, 0.113, 0.001),
    new THREE.MeshStandardMaterial({ color: 0x1c2b40, roughness: 0.7 }),
  );
  stripe.position.set(0, 0.059, 0.014);
  root.add(stripe);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.008, 24), black);
  badge.position.set(0, 0.018, 0.015);
  root.add(badge);
  // An instanced rubber stipple, fine enough to remain equipment rather than decoration.
  const dots = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.00062, 5),
    new THREE.MeshStandardMaterial({ color: 0x7f1225, roughness: 1 }),
    900,
  );
  const dummy = new THREE.Object3D();
  let i = 0;
  for (let y = -0.086; y <= 0.086; y += 0.0055)
    for (let x = -0.078; x <= 0.078; x += 0.0055) {
      if ((x * x) / (0.079 * 0.079) + (y * y) / (0.09 * 0.09) < 1) {
        dummy.position.set(x, 0.205 + y, 0.0071);
        dummy.updateMatrix();
        dots.setMatrixAt(i++, dummy.matrix);
      }
    }
  dots.count = i;
  root.add(dots);
  return root;
}
