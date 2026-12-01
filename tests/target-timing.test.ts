import { test } from "node:test";
import assert from "node:assert/strict";
import {
  targetTimingGeometry,
  ringArc,
  TARGET_TIMING_CONFIG as C,
} from "../src/ui/target-timing-model.ts";
import {
  evaluateContact,
  evaluatedTiming,
} from "../src/game/contact-evaluation.ts";
import type { ContactInput } from "../src/game/contact-evaluation.ts";
const neutral: ContactInput = {
  side: 0,
  point: { x: 0.05, y: 1.3, z: 2.4 },
  incoming: { x: 0, y: -0.2, z: 4.2 },
  spin: 0.25,
  sideSpin: 0,
  body: { x: 0, z: 2.9 },
  after: 0.35,
  preparation: 0.65,
  charge: 0.5,
  selected: "topspin",
};

test("reticle green window agrees with actual contact evaluator for early, ideal and late releases across six shots", () => {
  for (const selected of [
    "topspin",
    "smash",
    "chop",
    "drop",
    "block",
    "lob",
  ] as const) {
    const context = evaluateContact({ ...neutral, selected });
    for (const error of [
      -context.goodTolerance - 0.001,
      -context.goodTolerance,
      0,
      context.goodTolerance,
      context.goodTolerance + 0.001,
    ]) {
      const visual = targetTimingGeometry(
        -error,
        context.goodTolerance,
        context.canPrepare,
      );
      const actual = evaluatedTiming(error, context);
      assert.equal(visual.inside, ["PERFECT", "GOOD"].includes(actual.label));
      assert.equal(visual.angle, -90 + error * C.degreesPerSecond);
    }
  }
});
test("contextual green arc widens for block and contracts under actual attack pressure", () => {
  const block = evaluateContact({ ...neutral, selected: "block" });
  const smash = evaluateContact({ ...neutral, selected: "smash" });
  const pressured = evaluateContact({
    ...neutral,
    incoming: { x: 5, y: -1, z: 10 },
    spin: 1.1,
    body: { x: -0.6, z: 2.9, vx: -2, recovery: 0.2 },
    preparation: 0.12,
  });
  const easy = evaluateContact(neutral);
  const width = (c: ReturnType<typeof evaluateContact>) =>
    targetTimingGeometry(0, c.goodTolerance, c.canPrepare).zoneDegrees;
  assert.ok(width(block) > width(smash));
  assert.ok(width(pressured) < width(easy));
});
test("unreachable contact never advertises green, and sweeping positions are derived from countdown rather than wall time", () => {
  const c = evaluateContact({
    ...neutral,
    point: { x: 5, y: 1.3, z: 2.4 },
    after: 0.02,
  });
  assert.equal(c.canPrepare, false);
  assert.equal(
    targetTimingGeometry(0, c.goodTolerance, c.canPrepare).showGreen,
    false,
  );
  for (const t of [0.72, 0.4, 0.1, 0, -0.1]) {
    const a = targetTimingGeometry(t, 0.055, true);
    assert.equal(a.angle, -90 - t * C.degreesPerSecond);
    assert.ok(Number.isFinite(a.meterPosition));
  }
  const at = targetTimingGeometry(0, 0.055, true);
  assert.equal(at.angle, -90);
  assert.equal(at.meterPosition, 0.5);
  assert.equal(at.zoneStart, -90 - 0.055 * C.degreesPerSecond);
  assert.equal(at.zoneEnd, -90 + 0.055 * C.degreesPerSecond);
  assert.ok(!ringArc(at.zoneStart, at.zoneEnd).includes("NaN"));
});
test("display mapping never mutates the shared contact assessment", () => {
  const c = evaluateContact(neutral),
    before = structuredClone(c);
  for (let i = 0; i < 100; i++)
    targetTimingGeometry(0.7 - i * 0.01, c.goodTolerance, c.canPrepare);
  assert.deepEqual(c, before);
});
