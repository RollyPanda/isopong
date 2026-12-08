import { test } from "node:test";
import assert from "node:assert/strict";
import { RenderBudget } from "../src/core/render-budget.ts";
const run = (budget: RenderBudget, dt: number, seconds: number) => {
  const changes: number[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const ratio = budget.sample(dt);
    if (ratio !== null) changes.push(ratio);
  }
  return changes;
};
test("sustained slow rendering lowers resolution, isolated stalls do not", () => {
  const b = new RenderBudget(1.5);
  run(b, 1 / 60, 4);
  b.sample(0.09);
  run(b, 1 / 60, 3);
  assert.equal(b.ratio, 1.5);
  assert.ok(run(b, 1 / 30, 4).length > 0);
  assert.ok(b.ratio < 1.5);
  run(b, 1 / 30, 30);
  assert.equal(b.ratio, 0.8);
});
test("resolution recovers slowly within the selected quality cap", () => {
  const b = new RenderBudget(1.5);
  run(b, 1 / 30, 8);
  const reduced = b.ratio;
  assert.ok(run(b, 1 / 60, 3).every((ratio) => ratio <= reduced));
  run(b, 1 / 60, 100);
  assert.ok(b.ratio > reduced);
  assert.ok(b.ratio <= 1.5);
  b.setCap(1);
  assert.equal(b.ratio, 1);
  run(b, 1 / 60, 30);
  assert.equal(b.ratio, 1);
});
test("suspended tabs and invalid deltas cannot drive adaptive quality", () => {
  const b = new RenderBudget(1.5);
  for (let i = 0; i < 100; i++) {
    assert.equal(b.sample(3), null);
    assert.equal(b.sample(0), null);
    assert.equal(b.sample(-1), null);
  }
  assert.equal(b.ratio, 1.5);
});
