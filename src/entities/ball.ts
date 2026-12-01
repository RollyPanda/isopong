import * as THREE from "three";
import { BALL_RADIUS } from "../core/config";
export function createBall() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f5f8ff";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#6b91bd";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(128, 64, 90, 25, -0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#527eaf";
  ctx.font = "bold 23px Arial";
  ctx.fillText("R", 113, 74);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS, 32, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      roughness: 0.4,
      metalness: 0,
    }),
  );
  ball.name = "40 mm serving ball";
  ball.castShadow = true;
  return ball;
}
