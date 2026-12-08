import { POSE } from "../src/characters/pose-config.ts";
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
  const stopped = pose(4, 0);
  assert.deepEqual(pose(5, 0), stopped);
});

test("a low receive lowers the stance while keeping arm lengths and the camera root stable", () => {
  const c = createCharacter();
  animatePlayer(c, 0, -0.42, 0, false, "backspin", 0, 0.4, false, "push");
  const root = c.root.position.clone();
  trackPaddle(c, new Vector3(0.1, 0.84, -0.36), 0, "backspin", 0, 0.4, "push");
  assert.ok(c.head.position.y < 1.51);
  assert.ok(Math.abs(c.legs.right.knee.rotation.x) > 0.7);
  c.root.updateMatrixWorld(true);
  const visible = c.arms.right.wrist.localToWorld(
    new Vector3(PADDLE_CONTACT.x, PADDLE_CONTACT.y, PADDLE_CONTACT.z),
  );
  assert.ok(visible.distanceTo(new Vector3(0.1, 0.84, -0.36)) < 1e-7);
  assert.deepEqual(c.root.position, root);
  assert.equal(c.arms.right.shoulder.scale.x, 1);
  animatePlayer(c, 1, -0.42, 0, false, "flat", 1, 0.4, false);
  const expected =
    POSE.waist +
    (POSE.head - POSE.waist) * Math.cos(POSE.readyLean) +
    0.016 * Math.sin(POSE.readyLean);
  assert.ok(Math.abs(c.head.position.y - expected) < 1e-9);
  assert.equal(c.torso.position.y, POSE.waist);
});

test("ready and low receiving poses keep both shoe soles on the floor", () => {
  const c = createCharacter();
  c.root.position.y = -0.055;
  const assertFeet = () => {
    c.root.updateMatrixWorld(true);
    for (const leg of Object.values(c.legs)) {
      const sole = leg.ankle.localToWorld(new Vector3(0, -POSE.soleToAnkle, 0));
      assert.ok(Math.abs(sole.y) < 1e-7, String(sole.y));
      assert.equal(leg.hip.scale.x, 1);
      assert.equal(leg.knee.scale.x, 1);
    }
  };
  animatePlayer(c, 0, -0.42, 0, false, "flat", 1, 0.5, false);
  assertFeet();
  assert.ok(c.arms.right.shoulder.position.z < 0);
  assert.ok(c.head.position.z < 0);
  trackPaddle(c, new Vector3(0.1, 0.84, -0.36), 0, "backspin", 0, 0.4, "push");
  assertFeet();
});

test("the supporting foot stays fixed in world space during a short lateral step", () => {
  const c = createCharacter(),
    target = new Vector3();
  animateOpponent(c, 0, false, target, "flat", 1, 0.5, undefined, 0, 0);
  c.root.updateMatrixWorld(true);
  const before = c.legs.left.ankle.getWorldPosition(new Vector3());
  c.root.position.x = 0.02;
  animateOpponent(c, 0.02, false, target, "flat", 1, 0.5, undefined, 1, 0);
  c.root.updateMatrixWorld(true);
  const after = c.legs.left.ankle.getWorldPosition(new Vector3());
  assert.ok(before.distanceTo(after) < 1e-7, String(before.distanceTo(after)));
});

test("rigid anatomy stays within the render budget without losing animated joints", () => {
  for (const firstPerson of [false, true]) {
    const c = createCharacter(firstPerson);
    let surfaces = 0;
    c.root.traverse((o) => {
      if (o.type === "Mesh") surfaces++;
    });
    // Includes translucent depth prepasses and both dynamic foot shadows.
    assert.ok(surfaces <= 36, `Too many body submissions: ${surfaces}`);
    for (const arm of Object.values(c.arms)) {
      assert.equal(arm.elbow.parent, arm.shoulder);
      assert.equal(arm.wrist.parent, arm.elbow);
      assert.equal(arm.hand.parent, arm.wrist);
    }
    for (const leg of Object.values(c.legs)) {
      assert.equal(leg.knee.parent, leg.hip);
      assert.equal(leg.ankle.parent, leg.knee);
    }
    const bounds = c.arms.right.hand.children[0] as import("three").Mesh;
    bounds.geometry.computeBoundingBox();
    // The extended index reaches onto the blade; the grip stays below its sweet spot.
    assert.ok(bounds.geometry.boundingBox!.max.y > 0.15);
    assert.ok(bounds.geometry.boundingBox!.max.y < 0.18);
  }
});
