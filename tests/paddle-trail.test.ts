import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { PaddleTrail } from "../src/game/paddle-trail.ts";

test("paddle trails follow blade world transforms, fade and clear when hidden", () => {
  const scene = new THREE.Scene(),
    paddle = new THREE.Group();
  scene.add(paddle);
  const trail = new PaddleTrail(scene);
  paddle.updateMatrixWorld();
  trail.update(paddle, 0, false, true);
  paddle.position.set(0.2, 0.1, -0.1);
  paddle.updateMatrixWorld();
  trail.update(paddle, 0.016, true, true);
  assert.equal(trail.samples.length, 2);
  assert.ok(Math.abs(trail.samples[1].top.x - 0.2) < 1e-8);
  assert.ok(
    Math.abs(trail.samples[1].top.y - (0.305 + trail.style.width / 2)) < 1e-8,
  );
  assert.equal(trail.mesh.geometry.drawRange.count, 6);
  const alpha = trail.mesh.geometry.getAttribute("color").getW(2);
  trail.update(paddle, 0.07, false, true);
  assert.ok(trail.mesh.geometry.getAttribute("color").getW(2) < alpha);
  trail.update(paddle, 0.08, false, false);
  assert.equal(trail.samples.length, 0);
  assert.equal(trail.mesh.visible, false);
});
test("separate swings and discontinuities never connect stale paddle positions", () => {
  const scene = new THREE.Scene(),
    paddle = new THREE.Group(),
    trail = new PaddleTrail(scene);
  trail.update(paddle, 0, false, true);
  trail.update(paddle, 0.01, true, true);
  trail.update(paddle, 0.02, false, true);
  trail.update(paddle, 0.03, true, true);
  assert.equal(trail.samples.length, 2);
  assert.equal(trail.samples[0].at, 0.02);
  trail.update(paddle, 0.4, true, true);
  assert.equal(trail.samples.length, 0);
});
