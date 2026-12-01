import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveMovement } from "../src/player/physics.ts";
import { TABLE, PLAYER } from "../src/core/config.ts";
test("forward movement cannot tunnel through the table", () => {
  const [x, z] = resolveMovement(0, 3, 0, -10);
  assert.equal(x, 0);
  assert.ok(z >= TABLE.length / 2 + PLAYER.radius);
});
test("lateral movement slides at the table edge", () => {
  const [x, z] = resolveMovement(1.6, 0.8, -2, 0);
  assert.ok(x >= TABLE.width / 2 + PLAYER.radius);
  assert.equal(z, 0.8);
});
test("players can move alongside the table and stay on their side", () => {
  const [x, z] = resolveMovement(1.4, 2, 0, -3);
  assert.equal(x, 1.4);
  assert.equal(z, PLAYER.minZ);
});
test("movement stays within competition barriers", () => {
  const [x, z] = resolveMovement(0, 3, 100, 100);
  assert.equal(x, PLAYER.maxX);
  assert.equal(z, PLAYER.maxZ);
});
test("backward movement away from the table remains free", () => {
  const [x, z] = resolveMovement(0, 1.7, 0, 0.5);
  assert.equal(x, 0);
  assert.ok(Math.abs(z - 2.2) < 1e-8);
});
