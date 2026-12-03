import { test } from "node:test";
import assert from "node:assert/strict";
import { Duel } from "../server/duel.ts";
import { STEP, type Side } from "../src/game/match.ts";
import { INPUT_LEAD, type Command } from "../src/online/protocol.ts";

function receive(side: Side, rtt: number, error: number) {
  const d = new Duel("fixture"),
    m = d.match,
    s = side === 0 ? 1 : -1;
  m.phase = "rally";
  m.lastHitter = side === 0 ? 1 : 0;
  m.serveStage = 2;
  m.bounces = 1;
  m.position = { x: s * 0.08, y: 1.36, z: s * 1.24 };
  m.velocity = { x: 0, y: 0.95, z: s * 3.6 };
  m.update(0, d.players[0].frame, m.position, d.players[1].frame);
  const contact = m.releaseIn(d.players[side].frame, 0.04, side)!;
  const inputAt = (contact + error - INPUT_LEAD) * 1000;
  const latency = rtt / 2 + 5;
  let queued = false;
  for (let i = 0; i < 240; i++) {
    const now = i * STEP * 1000;
    if (!queued && now >= inputAt + latency) {
      queued = true;
      const base: Command = {
        type: "input",
        action: "press",
        at: inputAt,
        recipe: "topspin",
        dx: -1,
        dz: -1,
        yaw: 0,
        pitch: -0.42,
        seq: 1,
        match: d.id,
        rally: m.rallyId,
      };
      d.accept(side, base, now, rtt);
      d.accept(side, { ...base, action: "release", seq: 2 }, now, rtt);
      d.accept(side, { ...base, action: "release", seq: 2 }, now, rtt);
    }
    d.step();
    if (m.contact?.side === side)
      return {
        quality: m.contact.quality,
        error: m.contact.error,
        velocity: m.velocity,
        spin: m.spin,
        sideSpin: m.sideSpin,
        tick: i,
      };
  }
  assert.fail("No physical return from seat " + side);
}
test("both seats get mirrored diagonal returns, identical release grades and contact ticks across network delays", () => {
  for (const error of [-0.034, -0.011, 0.011, 0.035]) {
    const baseline = receive(0, 0, error);
    for (const rtt of [30, 80, 150])
      for (const seat of [0, 1] as const) {
        const result = receive(seat, rtt, error),
          s = seat === 0 ? 1 : -1;
        assert.equal(result.tick, baseline.tick);
        assert.ok(Math.abs(result.error - baseline.error) < 1e-8);
        assert.ok(Math.abs(result.quality - baseline.quality) < 1e-7);
        assert.ok(
          Math.abs(result.velocity.x * s - baseline.velocity.x) < 0.002,
        );
        assert.ok(
          Math.abs(result.velocity.z * s - baseline.velocity.z) < 0.002,
        );
        assert.ok(result.spin > 0 && result.sideSpin > 0);
      }
  }
});

test("far-side human contact preview honors their selected shot and sends its real window", () => {
  const duel = new Duel("preview");
  duel.players[1].stroke.recipe = "block";
  duel.step();
  const assessment = duel.match.assessment(1, duel.players[1].frame);
  assert.equal(assessment.selected, "block");
  duel.match.lastHitter = 0;
  const frame = duel.frame(1000);
  assert.equal(frame.timing.good, assessment.goodTolerance);
  assert.equal(frame.timing.reachable, assessment.canPrepare);
});

test("snapshots expose the actual preparation and spin for each human seat", () => {
  const duel = new Duel("animation");
  duel.match.phase = "rally";
  duel.players[1].stroke.recipe = "chop";
  duel.players[1].stroke.begin(0, "mouse");
  duel.match.time = 0.35;
  duel.match.spin = -0.8;
  duel.match.sideSpin = 0.4;
  const frame = duel.frame(1000);
  assert.equal(frame.bodies[1].recipe, "chop");
  assert.ok(Math.abs(frame.bodies[1].charge - 0.5) < 1e-8);
  assert.equal(frame.bodies[0].charge, 0);
  assert.equal(frame.spin, -0.8);
  assert.equal(frame.sideSpin, 0.4);
});
