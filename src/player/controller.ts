import { contactBodyTarget } from "../game/contact-evaluation.ts";
import type { ShotRecipe } from "../game/balance.ts";
import * as THREE from "three";
import { keyboardAim } from "./aim.ts";
import { FootworkMotor } from "./footwork.ts";
import { FOOTWORK_CONFIG as C } from "../game/balance.ts";
import type { V3 } from "../game/ball-physics.ts";
import { PLAYER, VIEW } from "../core/config.ts";
import type { Input } from "./input";
import type { GameState } from "../core/state";
export class PlayerController {
  readonly position = new THREE.Vector3(0, 0, PLAYER.startZ);
  readonly motor = new FootworkMotor();
  private reaction = 0;
  private override = 0;
  private autoTarget: { x: number; z: number } = { x: 0, z: C.readyDepth };
  get lateralSpeed() {
    return this.motor.velocity.x;
  }
  yaw = 0;
  pitch = -0.35;
  aimYaw = 0;
  aimPitch = -0.42;
  private targetYaw = 0;
  private targetPitch = -0.42;
  brush = 0;
  readonly camera: THREE.PerspectiveCamera;
  readonly input: Input;
  readonly state: GameState;
  constructor(camera: THREE.PerspectiveCamera, input: Input, state: GameState) {
    this.camera = camera;
    this.input = input;
    this.state = state;
    camera.rotation.order = "YXZ";
    input.onLook = (x, y) => {
      this.targetYaw = THREE.MathUtils.clamp(
        this.targetYaw - x * state.sensitivity,
        -0.36,
        0.36,
      );
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - y * state.sensitivity * 0.6,
        -0.64,
        -0.21,
      );
      this.brush = THREE.MathUtils.clamp(x * 0.015, -0.5, 0.5);
    };
    let previousCursor: { x: number; y: number } | null = null;
    input.onAim = (x, y) => {
      if (previousCursor)
        input.onLook(
          (x - previousCursor.x) * 500,
          (y - previousCursor.y) * 350,
        );
      previousCursor = { x, y };
    };
    this.sync();
  }
  reset() {
    this.position.set(0, 0, PLAYER.startZ);
    this.motor.reset();
    this.reaction = 0;
    this.override = 0;
    this.yaw = 0;
    this.pitch = -0.35;
    this.aimYaw = this.targetYaw = 0;
    this.aimPitch = this.targetPitch = -0.42;
    this.sync();
  }
  sync() {
    this.camera.position.copy(this.position);
    this.camera.position.y = PLAYER.eyeHeight;
    this.camera.position.z -= VIEW.eyeForward;
    if (this.state.mode !== "active")
      this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
  trackBall(ball: { x: number; y: number; z: number }, dt: number) {
    const yaw = this.state.cameraAssist
      ? THREE.MathUtils.clamp(
          Math.atan2(this.position.x - ball.x, this.position.z - ball.z) * 0.18,
          -0.075,
          0.075,
        )
      : 0;
    const pitch = this.state.cameraAssist
      ? -0.35 + THREE.MathUtils.clamp((ball.y - 1.15) * 0.035, -0.025, 0.025)
      : -0.35;
    const alpha = 1 - Math.exp(-dt * 5);
    this.camera.rotation.y += (yaw - this.camera.rotation.y) * alpha;
    this.camera.rotation.x += (pitch - this.camera.rotation.x) * alpha;
  }
  update(
    dt: number,
    simulationDt = dt,
    observable?: {
      contact: V3 | null;
      incoming: boolean;
      recovering: boolean;
      recoveryTarget?: { x: number; z: number };
      selected?: ShotRecipe;
    },
  ) {
    const k = this.input.keys;
    const bindings = this.input.bindings;
    let x = 0,
      z = 0;
    if (this.input.active) {
      x = Number(k.has(bindings.spinRight)) - Number(k.has(bindings.spinLeft));
      z = Number(k.has(bindings.spinBack)) - Number(k.has(bindings.spinTop));
    }
    if (this.input.active) {
      const aim = keyboardAim(
        this.targetYaw,
        this.targetPitch,
        k,
        dt,
        bindings,
      );
      this.targetYaw = aim.yaw;
      this.targetPitch = aim.pitch;
    }
    const smoothing = 1 - Math.exp(-dt * 22);
    this.aimYaw += (this.targetYaw - this.aimYaw) * smoothing;
    this.aimPitch += (this.targetPitch - this.aimPitch) * smoothing;
    this.brush *= Math.exp(-dt * 9);
    const mode = this.state.movementMode ?? "manual";
    if (x || z) this.override = C.manualOverrideDuration;
    else this.override = Math.max(0, this.override - simulationDt);
    this.reaction += simulationDt;
    if (observable && this.reaction >= C.reactionTime) {
      this.reaction %= C.reactionTime;
      if (!observable.incoming)
        this.autoTarget = observable.recoveryTarget ?? {
          x: 0,
          z: C.readyDepth,
        };
      else if (observable.contact)
        this.autoTarget = contactBodyTarget(
          observable.contact,
          0,
          observable.selected,
        );
      // A late/temporarily unavailable forecast must not trigger recovery away from the ball.
    }
    let target = this.autoTarget;
    if (mode === "manual" || (mode === "assisted" && this.override > 0)) {
      const length = Math.hypot(x, z) || 1;
      const shift = k.has(bindings.sprint);
      target = {
        x: this.position.x + (x / length) * (shift ? 1.2 : 0.8),
        z: this.position.z + (z / length) * 0.75,
      };
    }
    let next = { x: this.position.x, z: this.position.z };
    for (let elapsed = 0; elapsed < simulationDt; elapsed += 1 / 240)
      next = this.motor.step(
        next,
        target,
        Math.min(1 / 240, simulationDt - elapsed),
        0,
        (mode === "manual" || (mode === "assisted" && this.override > 0)) &&
          !k.has(bindings.sprint)
          ? 0.78
          : 1,
        observable?.recovering ?? false,
      );
    this.position.x = next.x;
    this.position.z = next.z;
    this.sync();
  }
}
