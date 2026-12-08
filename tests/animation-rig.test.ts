import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { createCharacter } from "../src/characters/character.ts";
import {
  animatePlayer,
  animateOpponent,
  trackPaddle,
} from "../src/characters/animation.ts";
import { PADDLE_CONTACT } from "../src/core/config.ts";
test("the posed blade surface meets the ball without stretching either arm segment", () => {
  const c = createCharacter();
  for (const x of [-0.12, 0.18, 0.32])
    for (const spin of ["topspin", "flat", "backspin"] as const) {
      animatePlayer(
        c,
        1,
        -0.42,
        0,
        false,
        spin,
        0,
        0.7,
        false,
        x < 0 ? "backhand-drive" : "topspin-loop",
      );
      const contact = new Vector3(x, 1.15, -0.4);
      trackPaddle(c, contact, 0, spin, 0, 0.7);
      c.root.updateMatrixWorld(true);
      const visible = c.arms.right.wrist.localToWorld(
        new Vector3(PADDLE_CONTACT.x, PADDLE_CONTACT.y, PADDLE_CONTACT.z),
      );
      assert.ok(
        visible.distanceTo(contact) < 1e-7,
        `${spin} ${x}: ${visible.distanceTo(contact)}`,
      );
      assert.equal(c.arms.right.shoulder.scale.x, 1);
      assert.equal(c.arms.right.wrist.scale.x, 1);
    }
});
test("stationary athletes do not shuffle and movement-driven steps settle at rest", () => {
  const c = createCharacter(),
    target = new Vector3();
  const pose = (time: number, speed: number) => {
    animateOpponent(
      c,
      time,
      false,
      target,
      "flat",
      1,
      0.5,
      undefined,
      speed,
      0,
    );
    return [
      c.legs.left.knee.rotation.x,
      c.legs.right.knee.rotation.x,
      c.legs.left.hip.rotation.z,
    ];
  };
  assert.deepEqual(pose(1, 0), pose(2, 0));
  const neutral = pose(3, 0),
    moving = pose(3.03, 1.7);
  assert.notDeepEqual(neutral, moving);
  assert.deepEqual(pose(4, 0), neutral);
});

test("a low receive lowers the stance while keeping arm lengths and the camera root stable", () => {
  const c = createCharacter();
  animatePlayer(c, 0, -0.42, 0, false, "backspin", 0, 0.4, false, "push");
  const root = c.root.position.clone();
  trackPaddle(c, new Vector3(0.1, 0.84, -0.36), 0, "backspin", 0, 0.4, "push");
  assert.ok(c.head.position.y < 1.51);
  assert.ok(c.legs.right.knee.rotation.x > 0.7);
  c.root.updateMatrixWorld(true);
  const visible = c.arms.right.wrist.localToWorld(
    new Vector3(PADDLE_CONTACT.x, PADDLE_CONTACT.y, PADDLE_CONTACT.z),
  );
  assert.ok(visible.distanceTo(new Vector3(0.1, 0.84, -0.36)) < 1e-7);
  assert.deepEqual(c.root.position, root);
  assert.equal(c.arms.right.shoulder.scale.x, 1);
  animatePlayer(c, 1, -0.42, 0, false, "flat", 1, 0.4, false);
  assert.equal(c.head.position.y, 1.51);
  assert.equal(c.torso.position.y, 0);
});
