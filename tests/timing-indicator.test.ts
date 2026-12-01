import { test } from "node:test";
import assert from "node:assert/strict";
import {
  timingIndicatorAnchor,
  timingIndicatorScale,
  readableApproachRadius,
  visibleContactIndicator,
} from "../src/ui/timing-indicator.ts";
import { approachRadius } from "../src/game/timing.ts";

test("readability scales to 90/270px at 1080p and the size control has exact 50–200% multipliers", () => {
  for (const size of [0.5, 1, 2]) {
    const scale = timingIndicatorScale(1080, size);
    assert.equal(45 * 2 * scale, 90 * size);
    assert.equal(
      readableApproachRadius(approachRadius(0.72)) * 2 * scale,
      270 * size,
    );
  }
  assert.equal(90 * timingIndicatorScale(720, 1), 60);
  assert.ok(90 * timingIndicatorScale(360, 1) >= 49);
});
test("all screen-space sizes cross the hit circle at the unchanged predicted release instant", () => {
  for (const size of [0.5, 1, 2])
    for (const height of [720, 1080, 1440]) {
      const scale = timingIndicatorScale(height, size);
      const at = (t: number) =>
        readableApproachRadius(approachRadius(t)) * scale;
      assert.ok(at(0.01) > 45 * scale);
      assert.equal(at(0), 45 * scale);
      assert.ok(at(-0.01) < 45 * scale);
      let previous = at(0.72);
      for (let t = 0.72 - 1 / 144; t >= -0.1; t -= 1 / 144) {
        assert.ok(at(t) <= previous);
        previous = at(t);
      }
    }
});
test("indicator placement modes only select display anchors, including offscreen ball and missing prediction", () => {
  const ball = { x: 300, y: 180, visible: false };
  const contact = { x: 520, y: 430, visible: true };
  assert.deepEqual(
    timingIndicatorAnchor("ball", ball, contact, 1920, 1080),
    ball,
  );
  assert.deepEqual(
    timingIndicatorAnchor("contact", ball, contact, 1920, 1080),
    contact,
  );
  assert.deepEqual(timingIndicatorAnchor("fixed", ball, null, 1920, 1080), {
    x: 960,
    y: 540,
    visible: true,
  });
  assert.equal(
    timingIndicatorAnchor("contact", ball, null, 1920, 1080).visible,
    false,
  );
  assert.deepEqual(ball, { x: 300, y: 180, visible: false });
});

test("predicted contact cues remain above the command strip without moving their exact target", () => {
  const target = { x: 1900, y: 1060, visible: true };
  for (const size of [0.5, 1, 2]) {
    const anchor = visibleContactIndicator(target, 1920, 1080, size);
    assert.ok(anchor.x + 144 * size < 1920);
    assert.ok(anchor.y + 144 * size < 1080 - 104);
    assert.equal(anchor.visible, true);
  }
  assert.deepEqual(target, { x: 1900, y: 1060, visible: true });
});
