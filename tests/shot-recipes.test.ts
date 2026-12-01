import { test } from "node:test";
import assert from "node:assert/strict";
import { StrokeControl } from "../src/game/stroke.ts";
import { strokeFlight, predictLanding } from "../src/game/ball-physics.ts";
import { strokeMotion } from "../src/game/stroke-motion.ts";
const aim = { yaw: 0, pitch: -0.28, x: 0 };
test("block keeps minimal preparation and an efficient compact path", () => {
  const shot = new StrokeControl().tap(0, "block", aim),
    origin = { x: 0, y: 1.2, z: 2.4 };
  assert.ok(shot.startup! < 0.025);
  const slow = strokeFlight(origin, { ...shot, incomingSpeed: 3 }, 0),
    fast = strokeFlight(origin, { ...shot, incomingSpeed: 12 }, 0);
  assert.ok(Math.abs(fast.velocity.z) > Math.abs(slow.velocity.z));
  assert.ok(predictLanding(fast).legal);
  const block = strokeMotion("flat", -0.7, 0.5, false, "block"),
    loop = strokeMotion("topspin", -0.7, 0.5, false, "topspin-loop");
  assert.ok(
    Math.hypot(block.x, block.y, block.z) < Math.hypot(loop.x, loop.y, loop.z),
  );
});
