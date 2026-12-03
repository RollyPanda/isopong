import * as THREE from "three";
import { createRendering } from "../core/rendering";
import { CourtView } from "../arena/court-view";
import { createArena } from "../arena/arena";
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
  const { renderer, surface, scene, camera } = createRendering(container),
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
    predX = 0,
    predZ = 0;
  return {
    setView(view: string) {
      flat = view !== "3d" || !renderer;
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
      dx: number,
      dz: number,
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
      // Immediate local motion blends onto the next authoritative foot position.
      const blend = 1 - Math.exp(-dt * 22);
      predX += (dx * 0.11 - predX) * blend;
      predZ += (dz * 0.11 - predZ) * blend;
      player.root.position.x = me.x * s + predX;
      player.root.position.z = me.z * s + predZ;
      opponent.root.position.x = THREE.MathUtils.damp(
        opponent.root.position.x,
        (them.x + them.vx * Math.min(0.08, advance)) * s,
        22,
        dt,
      );
      opponent.root.position.z = THREE.MathUtils.damp(
        opponent.root.position.z,
        (them.z + them.vz * Math.min(0.08, advance)) * s,
        22,
        dt,
      );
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
      );
      animateOpponent(
        opponent,
        t,
        reduced,
        player.root.position,
        impacts[1]?.spin,
        phases[1],
        0.5,
        impacts[1]?.strokeType,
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
