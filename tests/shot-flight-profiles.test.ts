import { test } from "node:test";
import assert from "node:assert/strict";
import { StrokeControl, shotSource } from "../src/game/stroke.ts";
import { SHOT_TUNING, type ShotRecipe } from "../src/game/balance.ts";
import {
  strokeFlight,
  integrateFlight,
  SURFACE,
  predictLanding,
  aimTarget,
  recipeAim,
  aerodynamicForces,
} from "../src/game/ball-physics.ts";

function shot(recipe: ShotRecipe, charge = 0.4, pitch = -0.36, yaw = 0) {
  const control = new StrokeControl();
  control.recipe = recipe;
  control.begin(0, shotSource(recipe));
  return control.release(charge, shotSource(recipe), { yaw, pitch, x: 0 })!;
}
function measure(recipe: ShotRecipe, charge = 0.4) {
  const origin = {
    x: 0,
    y: recipe === "smash" ? 1.65 : 1.2,
    z: recipe === "drop" ? 1.1 : 2,
  };
  const f = strokeFlight(
    origin,
    { ...shot(recipe, charge), incomingSpeed: 6 },
    0,
  );
  const speed = Math.hypot(f.velocity.x, f.velocity.z),
    spin = f.spin,
    initialY = f.velocity.y;
  const magnus = aerodynamicForces(f).magnus.y;
  let apex = origin.y,
    time = 0,
    net = 0;
  for (; time < 2; time += 1 / 240) {
    const previousZ = f.position.z;
    integrateFlight(f, 1 / 240);
    apex = Math.max(apex, f.position.y);
    if (previousZ > 0 && f.position.z <= 0) net = f.position.y;
    if (f.position.y < SURFACE && f.velocity.y < 0) break;
  }
  return { speed, apex, time, net, spin, magnus, initialY };
}
test("topspin is medium pace with a low/medium arc and real downward Magnus dip", () => {
  const top = measure("topspin");
  assert.ok(top.speed > 5.5 && top.speed < 8.5, JSON.stringify(top));
  assert.ok(top.apex > 1.25 && top.apex < 1.65, JSON.stringify(top));
  assert.ok(top.net > 0.94 && top.net < 1.5);
  assert.ok(top.spin > 0 && top.magnus < -1);
});
test("block is lower and slower than topspin, smash is a fast descending attack, lob buys high slow flight", () => {
  const top = measure("topspin"),
    block = measure("block"),
    smash = measure("smash"),
    lob = measure("lob"),
    chop = measure("chop"),
    drop = measure("drop");
  assert.ok(
    block.speed < top.speed && block.apex < top.apex,
    JSON.stringify({ top, block }),
  );
  assert.ok(block.speed > 4 && block.apex < 1.45);
  assert.ok(
    smash.speed > 11 &&
      smash.speed > top.speed * 1.6 &&
      smash.initialY < 0 &&
      smash.apex <= 1.7,
    JSON.stringify(smash),
  );
  assert.ok(
    lob.apex > 2.5 && lob.speed < 3.5 && lob.time > 1.15,
    JSON.stringify(lob),
  );
  assert.ok(chop.spin < 0 && chop.speed < top.speed && chop.apex < 1.5);
  assert.ok(drop.speed < block.speed && drop.apex < 1.35 && drop.time > 0.4);
  assert.ok(measure("smash", 0.7).speed > measure("smash", 0).speed);
  assert.ok(measure("lob", 0.7).apex > measure("lob", 0).apex);
});
test("every shot calibrates legal perfect landings across sides, power, placement and contact depth", () => {
  for (const recipe of Object.keys(SHOT_TUNING) as ShotRecipe[])
    for (const side of [-1, 1])
      for (const charge of [0, 0.7])
        for (const contact of [
          { y: 1.05, z: 1.15 },
          { y: 1.3, z: 2 },
          { y: 1.6, z: 3.1 },
        ])
          for (const aim of [
            { pitch: -0.62, yaw: -0.2 },
            { pitch: -0.42, yaw: 0 },
            { pitch: -0.24, yaw: 0.2 },
          ]) {
            const origin = {
              x: 0.1,
              y: recipe === "smash" ? Math.max(1.55, contact.y) : contact.y,
              z: contact.z * side,
            };
            const stroke = shot(recipe, charge, aim.pitch, aim.yaw);
            const target = aimTarget(origin, recipeAim(stroke.aim, recipe));
            const landing = predictLanding(strokeFlight(origin, stroke, 0));
            assert.ok(
              landing.legal,
              JSON.stringify({ recipe, side, charge, contact, aim, landing }),
            );
            assert.ok(
              Math.hypot(target.x - landing.x, target.z - landing.z) < 0.004,
              JSON.stringify({ recipe, target, landing }),
            );
          }
});
