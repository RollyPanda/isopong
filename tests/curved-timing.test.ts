import { test } from "node:test";
import assert from "node:assert/strict";
import {
  curvedTimingGeometry,
  curvedTimingProgress,
  curvedRibbon,
  curvedMarker,
  curvePoint,
} from "../src/ui/curved-timing-model.ts";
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
test("curved green maps exactly to PERFECT, not the broader GOOD window, for all six shots", () => {
  for (const selected of [
    "topspin",
    "smash",
    "chop",
    "drop",
    "block",
    "lob",
  ] as const) {
    const c = evaluateContact({ ...neutral, selected });
    for (const e of [
      -c.perfectTolerance - 0.001,
      -c.perfectTolerance,
      0,
      c.perfectTolerance,
      c.perfectTolerance + 0.001,
      c.goodTolerance,
    ]) {
      const g = curvedTimingGeometry(-e, c.perfectTolerance, c.canPrepare);
      assert.equal(g.inside, evaluatedTiming(e, c).label === "PERFECT");
      if (g.inside)
        assert.ok(
          g.progress >= g.greenStart - 1e-10 &&
            g.progress <= g.greenEnd + 1e-10,
        );
    }
    const g = curvedTimingGeometry(0, c.perfectTolerance, true);
    assert.ok(g.greenStart > 0.7 && g.greenEnd < 1);
  }
});
test("actual block windows are wider than smash; physical pressure narrows the curved green zone", () => {
  const width = (i: ContactInput) => {
    const c = evaluateContact(i),
      g = curvedTimingGeometry(0, c.perfectTolerance, c.canPrepare);
    return g.greenEnd - g.greenStart;
  };
  assert.ok(
    width({ ...neutral, selected: "block" }) >
      width({ ...neutral, selected: "smash" }),
  );
  assert.ok(
    width({
      ...neutral,
      incoming: { x: 5, y: -1, z: 10 },
      spin: 1.1,
      body: { x: -0.6, z: 2.9, vx: -2, recovery: 0.2 },
      preparation: 0.12,
    }) < width(neutral),
  );
});
test("curved progression is monotonic and exposes late release beyond the cap without a false green", () => {
  let previous = -Infinity;
  for (let e = -0.72; e <= 0.24; e += 0.001) {
    const p = curvedTimingProgress(e);
    assert.ok(p > previous);
    previous = p;
  }
  assert.ok(curvedTimingProgress(-0.72) < 0.001);
  assert.equal(curvedTimingProgress(0), 0.86);
  assert.ok(curvedTimingGeometry(-0.1, 0.02, true).marker > 1);
  assert.equal(curvedTimingGeometry(0, 0.02, false).showGreen, false);
});
test("tapered reference geometry is thin at the target and expands upward without invalid coordinates", () => {
  const base = curvePoint(0),
    top = curvePoint(1);
  assert.equal(Math.hypot(base.x, base.y), 0);
  assert.equal(top.y, -200);
  assert.ok(top.width > base.width * 8);
  assert.equal(curvedRibbon(0, 0), "");
  for (const p of [0, 0.2, 0.86, 1, 1.2]) {
    assert.ok(!curvedRibbon(0, p).includes("NaN"));
    assert.ok(!curvedMarker(p).includes("NaN"));
  }
});
