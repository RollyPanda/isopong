import { test } from "node:test";
import assert from "node:assert/strict";
import { strokeMotion } from "../src/game/stroke-motion.ts";
import type { Spin } from "../src/game/stroke.ts";
test("spin-specific brush paths meet at contact and recover to ready", () => {
  for (const spin of ["topspin", "flat", "backspin"] as Spin[]) {
    const hit = strokeMotion(spin, 0),
      ready = strokeMotion(spin, 1);
    for (const key of ["x", "y", "z", "twist"] as const) {
      assert.equal(Math.abs(hit[key]), 0);
      assert.equal(Math.abs(ready[key]), 0);
    }
  }
  assert.ok(strokeMotion("topspin", 0.35).y > 0.2);
  assert.ok(strokeMotion("backspin", 0.35).y < -0.13);
  assert.ok(Math.abs(strokeMotion("flat", 0.35).y) < 0.05);
  assert.ok(strokeMotion("topspin", 0).face < strokeMotion("flat", 0).face);
  assert.ok(strokeMotion("backspin", 0).face > strokeMotion("flat", 0).face);
});
test("motion is continuous, power-sensitive, with a compact backhand", () => {
  for (const spin of ["topspin", "flat", "backspin"] as Spin[]) {
    let previous = strokeMotion(spin, -1);
    for (let i = 0; i <= 400; i++) {
      const pose = strokeMotion(spin, -1 + i / 200);
      for (const value of Object.values(pose))
        assert.ok(Number.isFinite(value));
      assert.ok(Math.abs(pose.y - previous.y) < 0.015);
      previous = pose;
    }
    assert.equal(
      strokeMotion(spin, 0.3, 0.5, true).x,
      -strokeMotion(spin, 0.3, 0.5, false).x * 0.76,
    );
  }
  assert.ok(
    strokeMotion("topspin", 0.4, 1).y > strokeMotion("topspin", 0.4, 0).y,
  );
});

test("contact velocity is continuous, hips lead the hand, and recovery returns to neutral", () => {
  for (const type of [
    "topspin-loop",
    "backhand-drive",
    "block",
    "push",
    "drop",
    "flick",
    "lob",
    "chop",
    "smash",
    "counterloop",
    "serve",
  ] as const) {
    for (const backhand of [false, true]) {
      const eps = 0.00001,
        a = strokeMotion("topspin", -eps, 0.7, backhand, type),
        b = strokeMotion("topspin", eps, 0.7, backhand, type);
      for (const axis of ["x", "y", "z"] as const)
        assert.ok(
          Math.abs(-a[axis] / eps - b[axis] / eps) < 0.003,
          `${type} ${axis}`,
        );
      const contact = strokeMotion("topspin", 0, 0.7, backhand, type),
        ready = strokeMotion("topspin", 1, 0.7, backhand, type);
      assert.ok(
        Math.abs(contact.hipTurn) > 0 && Math.abs(contact.shoulderTurn) > 0,
      );
      assert.equal(Math.abs(ready.hipTurn), 0);
      assert.equal(Math.abs(ready.shoulderTurn), 0);
    }
  }
  const block = strokeMotion("flat", -0.6, 0.5, false, "block");
  const loop = strokeMotion("topspin", -0.6, 0.5, false, "topspin-loop");
  assert.ok(Math.abs(block.x) < Math.abs(loop.x) * 0.2);
  assert.ok(strokeMotion("topspin", 0.25, 0.5, false, "smash").y < 0);
  assert.ok(strokeMotion("topspin", 0.25, 0.5, false, "lob").y > 0);
});
