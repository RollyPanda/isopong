import * as THREE from "three";
import { createRendering } from "../core/rendering";
import { CourtView } from "../arena/court-view";
import { createArena } from "../arena/arena";
import { createBallEffects } from "../game/ball-effects";
import { bodyPosition } from "./network";
import { createBall } from "../entities/ball";
import { createPaddle } from "../entities/paddle";
import { createCharacter } from "../characters/character";
import {
  animatePlayer,
  animateOpponent,
  trackPaddle,
} from "../characters/animation";
import { PaddleTrail } from "../game/paddle-trail";
import { ContactBurst } from "../ui/contact-burst";
import { FORECAST_HZ, type Snapshot } from "./protocol";
import type { Side, MatchEvent } from "../game/match";
import type { ShotRecipe } from "../game/balance";

export function createCourt(container: HTMLElement) {
  const { renderer, surface, scene, camera, prepare3D } =
      createRendering(container),
    court = new CourtView(container);
  createArena(scene);
  const player = createCharacter(true),
    opponent = createCharacter();
  opponent.root.rotation.y = Math.PI;
  scene.add(player.root, opponent.root);
  const paddles = [createPaddle(), createPaddle()] as const;
  player.arms.right.wrist.add(paddles[0]);
  opponent.arms.right.wrist.add(paddles[1]);
  const trails = [new PaddleTrail(scene), new PaddleTrail(scene)] as const;
  const ball = createBall();
  const effects = createBallEffects(scene);
  scene.add(ball);
  const aim = new THREE.Mesh(
    new THREE.RingGeometry(0.051, 0.067, 24),
    new THREE.MeshBasicMaterial({ color: 0xa9eedf, side: THREE.DoubleSide }),
  );
  aim.rotation.x = -Math.PI / 2;
  aim.visible = false;
  scene.add(aim);
  const bounce = new THREE.Mesh(),
    path = new THREE.Line();
  bounce.visible = path.visible = false;
  const burst = new ContactBurst(container),
    tmp = new THREE.Vector3();
  const impacts: (MatchEvent & { at: number })[] = [];
  let flat = true,
    last = performance.now(),
    initialized = false,
    lastRally = -1;
  return {
    reset() {
      initialized = false;
      lastRally = -1;
      impacts.length = 0;
      effects.update(ball.position, false);
    },
    setView(view: string) {
      flat = view !== "3d" || !renderer;
      if (!flat) prepare3D();
      court.canvas.hidden = !flat;
      surface.hidden = flat;
      return flat ? "2d" : "3d";
    },
    hit(e: MatchEvent) {
      if (e.kind !== "paddle") return;
      impacts[e.side ?? 0] = { ...e, at: performance.now() / 1000 };
      burst.hit(e, performance.now() / 1000);
    },
    draw(
      f: Snapshot,
      seat: Side,
      advance: number,
      charge: number,
      selection: ShotRecipe,
      yaw: number,
      pitch: number,
      reduced: boolean,
    ) {
      const s = seat === 0 ? 1 : -1,
        now = performance.now(),
        dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000,
        k = Math.min(FORECAST_HZ * Math.max(0, advance), f.future.length - 1);
      const a = f.future[Math.floor(k)],
        b = f.future[Math.ceil(k)];
      ball.position
        .set(s * a.x, a.y, s * a.z)
        .lerp(tmp.set(s * b.x, b.y, s * b.z), k % 1);
      const me = f.bodies[seat],
        them = f.bodies[1 - seat];
      const local = bodyPosition(me, advance),
        remote = bodyPosition(them, advance);
      const blend = initialized ? 1 - Math.exp(-dt * 24) : 1;
      player.root.position.x += (local.x * s - player.root.position.x) * blend;
      player.root.position.z += (local.z * s - player.root.position.z) * blend;
      opponent.root.position.x +=
        (remote.x * s - opponent.root.position.x) * blend;
      opponent.root.position.z +=
        (remote.z * s - opponent.root.position.z) * blend;
      initialized = true;
      if (lastRally !== f.rally) {
        effects.update(ball.position, false);
        impacts.length = 0;
        lastRally = f.rally;
      }
      const phases = [0, 1].map((i) =>
        impacts[i] ? Math.min(1, (t - impacts[i].at) / 0.34) : 1,
      );
      animatePlayer(
        player,
        t,
        -0.42,
        0,
        reduced,
        impacts[0]?.spin,
        charge > 0 ? -0.22 : phases[0],
        0.55,
        f.phase === "ready",
        charge > 0
          ? selection === "topspin"
            ? "topspin-loop"
            : selection
          : impacts[0]?.strokeType,
        { x: me.vx * s, z: me.vz * s },
      );
      animateOpponent(
        opponent,
        t,
        reduced,
        player.root.position,
        them.charge > 0
          ? them.recipe === "chop" || them.recipe === "drop"
            ? "backspin"
            : "topspin"
          : impacts[1]?.spin,
        them.charge > 0 ? -0.22 : phases[1],
        0.5 + them.charge * 0.3,
        them.charge > 0
          ? them.recipe === "topspin"
            ? "topspin-loop"
            : them.recipe
          : impacts[1]?.strokeType,
        them.vx * s,
        them.vz * s,
      );
      for (const [i, c] of [player, opponent].entries()) {
        if (phases[i] < 1)
          trackPaddle(
            c,
            c.root.worldToLocal(tmp.copy(impacts[i].position)),
            0,
            impacts[i].spin,
            phases[i],
            impacts[i].power,
            impacts[i].strokeType,
          );
        trails[i].update(
          paddles[i],
          t,
          phases[i] < 0.7,
          !reduced && f.phase === "rally",
        );
      }
      aim.position.set(
        THREE.MathUtils.clamp(
          -Math.tan(yaw) * 2.4 + player.root.position.x * 0.2,
          -0.68,
          0.68,
        ),
        0.765,
        -THREE.MathUtils.clamp(0.78 + (pitch + 0.42) * 2.35, 0.26, 1.27),
      );
      ball.visible = ["ready", "rally", "toss"].includes(f.phase);
      if (!reduced) {
        const direction = Math.sign((b.z - a.z) * s);
        ball.rotation.x += direction * f.spin * 220 * dt;
        ball.rotation.y += f.sideSpin * 160 * dt;
      }
      effects.update(
        ball.position,
        !flat && (f.phase === "rally" || f.phase === "toss"),
        reduced ? 0 : f.spin,
        f.time + advance,
        !reduced,
      );

      camera.position.set(
        player.root.position.x,
        1.57,
        player.root.position.z + 0.13,
      );
      camera.lookAt(player.root.position.x * 0.2, 0.9, -0.5);
      camera.updateMatrixWorld();
      burst.draw(
        t,
        flat ? court.camera : camera,
        !reduced && f.phase === "rally",
      );
      if (flat)
        court.draw({
          player,
          opponent,
          ball: ball.position,
          ballVisible: ball.visible,
          aim,
          bounce,
          path,
          paddleTrails: trails,
          realTime: t,
          reducedMotion: reduced,
          ballSpin: f.spin,
        });
      else renderer?.render(scene, camera);
      tmp.copy(aim.position).project(flat ? court.camera : camera);
      return {
        x: ((tmp.x + 1) * innerWidth) / 2,
        y: ((1 - tmp.y) * innerHeight) / 2,
        visible: tmp.z >= -1 && tmp.z <= 1,
      };
    },
  };
}
