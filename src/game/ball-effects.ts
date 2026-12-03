import * as THREE from "three";
import { TABLE } from "../core/config";
export function createBallEffects(scene: THREE.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!,
    gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(0,5,18,.65)");
  gradient.addColorStop(1, "rgba(0,5,18,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.14),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  return {
    update(position: THREE.Vector3, live: boolean) {
      shadow.visible = live;
      const overTable =
        Math.abs(position.x) < TABLE.width / 2 &&
        Math.abs(position.z) < TABLE.length / 2;
      shadow.position.set(
        position.x,
        overTable ? TABLE.height + 0.004 : 0.005,
        position.z,
      );
      const height = Math.max(0, position.y - shadow.position.y);
      shadow.scale.setScalar(1 + height * 0.5);
      shadow.material.opacity = Math.max(0.15, 0.8 - height * 0.35);
    },
  };
}
