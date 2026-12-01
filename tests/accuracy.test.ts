import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aimTarget,
  strokeFlight,
  predictLanding,
  serveFlight,
  predictServeLanding,
} from "../src/game/ball-physics.ts";
import type { Spin, Stroke } from "../src/game/stroke.ts";
import { keyboardAim } from "../src/player/aim.ts";
test("the whole perfect gate lands on target for every spin, power, aim, and contact height", () => {
  for (const spin of ["topspin", "flat", "backspin"] as Spin[])
    for (const power of [0, 0.5, 1])
      for (const yaw of [-0.4, 0, 0.4])
        for (const pitch of [-0.64, -0.42, -0.2])
          for (const origin of [
            { x: 0, y: 0.82, z: 1 },
            { x: 0.7, y: 1.85, z: 3.5 },
            { x: -0.6, y: 1.15, z: 2.06 },
            { x: 0, y: 1.2, z: -2.06 },
          ])
            for (const error of [-0.03, 0, 0.03]) {
              const shot: Stroke = {
                id: 7,
                releasedAt: 0,
                spin,
                power,
                overcharge: 1,
                aim: { x: origin.x, yaw, pitch },
              };
              const target = aimTarget(origin, shot.aim),
                landing = predictLanding(strokeFlight(origin, shot, error, 1));
              assert.ok(
                landing.legal,
                JSON.stringify({ spin, power, origin, landing }),
              );
              assert.ok(
                Math.hypot(target.x - landing.x, target.z - landing.z) < 0.003,
              );
            }
});
test("perfect serves bounce on both halves and put the second bounce on the target", () => {
  for (const spin of ["topspin", "flat", "backspin"] as Spin[])
    for (const power of [0, 0.5, 1])
      for (const yaw of [-0.3, 0, 0.3])
        for (const pitch of [-0.64, -0.42, -0.2]) {
          const origin = { x: 0, y: 1.25, z: 1.89 },
            shot: Stroke = {
              id: 7,
              releasedAt: 0,
              spin,
              power,
              overcharge: 1,
              aim: { x: 0, yaw, pitch },
            };
          const target = aimTarget(origin, shot.aim),
            landing = predictServeLanding(serveFlight(origin, shot, 0.03));
          assert.ok(
            landing.legal,
            JSON.stringify({ spin, power, yaw, pitch, landing }),
          );
          assert.ok(
            Math.hypot(target.x - landing.x, target.z - landing.z) < 0.01,
          );
        }
});
test("arrow keys adjust width and depth, cancel opposite keys, and are frame-rate independent", () => {
  const origin = { x: 0, y: 1.2, z: 2.9 },
    base = aimTarget(origin, { x: 0, yaw: 0, pitch: -0.42 });
  for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
    const result = keyboardAim(0, -0.42, new Set([key]), 0.25),
      target = aimTarget(origin, { x: 0, ...result });
    if (key === "ArrowLeft") assert.ok(target.x < base.x);
    if (key === "ArrowRight") assert.ok(target.x > base.x);
    if (key === "ArrowUp") assert.ok(target.z < base.z);
    if (key === "ArrowDown") assert.ok(target.z > base.z);
  }
  assert.deepEqual(
    keyboardAim(
      0,
      -0.42,
      new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]),
      1,
    ),
    { yaw: 0, pitch: -0.42 },
  );
  const keys = new Set(["ArrowRight", "ArrowUp"]);
  const a = keyboardAim(0, -0.42, keys, 0.2);
  let b = { yaw: 0, pitch: -0.42 };
  for (let i = 0; i < 24; i++) b = keyboardAim(b.yaw, b.pitch, keys, 1 / 120);
  assert.ok(
    Math.abs(a.yaw - b.yaw) < 1e-10 && Math.abs(a.pitch - b.pitch) < 1e-10,
  );
});
