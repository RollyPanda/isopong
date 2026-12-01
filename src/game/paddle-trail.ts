import * as THREE from "three";
import type { V3 } from "./ball-physics";

export interface PaddleTrailStyle {
  color: string;
  opacity: number;
  lifetime: number;
  width: number;
}
export const DEFAULT_PADDLE_TRAIL: Readonly<PaddleTrailStyle> = {
  color: "#FFFFFF",
  opacity: 0.18,
  lifetime: 0.16,
  width: 0.11,
};
export interface PaddleTrailSample {
  top: V3;
  bottom: V3;
  at: number;
}
const CAPACITY = 48;
/** Actual blade positions, shared by both cameras. Appearance can later come from a loadout. */
export class PaddleTrail {
  readonly samples: PaddleTrailSample[] = [];
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private previous: PaddleTrailSample | null = null;
  private emitting = false;
  private readonly positions = new Float32Array((CAPACITY - 1) * 6 * 3);
  private readonly colors = new Float32Array((CAPACITY - 1) * 6 * 4);
  private readonly top = new THREE.Vector3();
  private readonly bottom = new THREE.Vector3();
  private readonly tint = new THREE.Color();
  readonly style: PaddleTrailStyle;
  constructor(
    scene: THREE.Scene,
    style: PaddleTrailStyle = { ...DEFAULT_PADDLE_TRAIL },
  ) {
    this.style = style;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 4));
    geometry.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        transparent: true,
        vertexColors: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.mesh.name = "Paddle swing trail";
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  clear() {
    this.samples.length = 0;
    this.previous = null;
    this.emitting = false;
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }
  update(paddle: THREE.Object3D, now: number, emit: boolean, visible: boolean) {
    if (!visible) {
      this.clear();
      return;
    }
    paddle.localToWorld(this.top.set(0, 0.205 + this.style.width / 2, 0.01));
    paddle.localToWorld(this.bottom.set(0, 0.205 - this.style.width / 2, 0.01));
    const sample = {
      top: { ...this.top },
      bottom: { ...this.bottom },
      at: now,
    };
    if (
      this.previous &&
      (now < this.previous.at || now - this.previous.at > 0.08)
    )
      this.clear();
    if (emit && this.previous && now > this.previous.at) {
      if (!this.emitting) {
        this.samples.length = 0;
        this.samples.push(this.previous);
      }
      this.samples.push(sample);
    }
    this.emitting = emit;
    this.previous = sample;
    while (
      this.samples.length &&
      (now - this.samples[0].at > this.style.lifetime ||
        this.samples.length > CAPACITY)
    )
      this.samples.shift();
    this.tint.set(this.style.color);
    let vertex = 0;
    for (let i = 1; i < this.samples.length; i++) {
      const a = this.samples[i - 1],
        b = this.samples[i];
      for (const [point, at] of [
        [a.top, a.at],
        [a.bottom, a.at],
        [b.top, b.at],
        [b.top, b.at],
        [a.bottom, a.at],
        [b.bottom, b.at],
      ] as const) {
        this.positions.set([point.x, point.y, point.z], vertex * 3);
        const alpha =
          this.style.opacity *
          Math.pow(Math.max(0, 1 - (now - at) / this.style.lifetime), 1.5);
        this.colors.set(
          [this.tint.r, this.tint.g, this.tint.b, alpha],
          vertex * 4,
        );
        vertex++;
      }
    }
    this.mesh.geometry.setDrawRange(0, vertex);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
    this.mesh.visible = vertex > 0;
  }
}
