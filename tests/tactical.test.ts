import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateContact,
  evaluatedTiming,
  resolveContactStroke,
} from "../src/game/contact-evaluation.ts";
import type { ContactInput } from "../src/game/contact-evaluation.ts";
import { SHOT_KEYS, SHOT_TUNING, PRACTICE_FEEDS } from "../src/game/balance.ts";
import { StrokeControl, shotSource } from "../src/game/stroke.ts";
import { strokeFlight, predictLanding } from "../src/game/ball-physics.ts";
import { approachRadius, inputSimulationTime } from "../src/game/timing.ts";
import { Match, STEP } from "../src/game/match.ts";
const aim = { yaw: 0, pitch: -0.28, x: 0 };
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
const c = (overrides: Partial<ContactInput> = {}) =>
  evaluateContact({ ...neutral, ...overrides });
const shot = (recipe: keyof typeof SHOT_TUNING) => {
  const control = new StrokeControl();
  control.recipe = recipe;
  control.begin(0, shotSource(recipe));
  return control.release(0.5, shotSource(recipe), aim)!;
};
test("only six independently selectable shots remain and contextual variations preserve the selected purpose", () => {
  assert.deepEqual(Object.values(SHOT_KEYS), [
    "topspin",
    "smash",
    "chop",
    "drop",
    "block",
    "lob",
  ]);
  assert.equal(
    c({ spin: 0.9, incoming: { x: 0, y: -0.2, z: 5 } }).variation,
    "counterloop",
  );
  const short = { point: { x: 0, y: 1.05, z: 0.95 }, body: { x: 0, z: 1.65 } };
  assert.equal(c(short).variation, "flick");
  assert.equal(c({ ...short, selected: "chop" }).variation, "push");
  assert.equal(
    c({ selected: "block", preparedFor: 0.3 }).variation,
    "punch-block",
  );
  assert.equal(c({ selected: "block", preparedFor: 0.02 }).variation, "block");
});
test("fast wide spinning pressure shrinks opportunities; block remains more forgiving than smash", () => {
  const pressure: Partial<ContactInput> = {
    point: { x: 0.72, y: 1.0, z: 2.4 },
    incoming: { x: 2, y: -1, z: 10 },
    spin: 1.3,
    body: { x: -0.3, z: 3, vx: -1.6, vz: 0.2, recovery: 0.22 },
    after: 0.12,
    preparation: 0.2,
  };
  const attack = c(pressure),
    block = c({ ...pressure, selected: "block" }),
    smash = c({ ...pressure, selected: "smash" });
  assert.ok(
    attack.balance < c().balance && attack.goodTolerance < c().goodTolerance,
  );
  assert.ok(block.goodTolerance > smash.goodTolerance);
  assert.ok(
    !c({ ...pressure, body: { x: -2, z: 4.5 }, after: 0.07 }).canPrepare,
  );
});
test("perfect timing is distinct from physical shot quality and low-ball smashes are not dominant", () => {
  const good = c({
    selected: "smash",
    point: { x: 0, y: 1.7, z: 2.4 },
    incoming: { x: 0, y: -0.2, z: 3 },
  });
  const bad = c({
    selected: "smash",
    point: { x: 0.4, y: 0.9, z: 2.4 },
    incoming: { x: 1, y: -1, z: 9 },
    spin: -1,
    body: { x: 0, z: 3.05, vx: -2, recovery: 0.2 },
    preparation: 0.12,
  });
  const strong = resolveContactStroke(shot("smash"), good, 0),
    weak = resolveContactStroke(shot("smash"), bad, 0);
  assert.equal(evaluatedTiming(0, good).label, "PERFECT");
  assert.equal(evaluatedTiming(0, bad).label, "PERFECT");
  assert.ok(strong.power > weak.power * 1.5);
  assert.ok(bad.reasons.includes("LOW SMASH CONTACT"));
  assert.ok(bad.compatibility < good.compatibility);
  assert.ok(
    c({
      selected: "topspin",
      point: bad.point,
      incoming: bad.incoming,
      spin: -1,
    }).maxPower > bad.maxPower,
  );
});
test("short pushes and flicks produce distinct legal spin responses; counterloops respond to incoming topspin", () => {
  const origin = { x: 0, y: 1.05, z: 0.95 },
    body = { x: 0, z: 1.65 };
  const push = resolveContactStroke(
    shot("chop"),
    c({ selected: "chop", point: origin, body }),
    0,
  );
  const flick = resolveContactStroke(
    shot("topspin"),
    c({ point: origin, body }),
    0,
  );
  const p = strokeFlight(origin, push, 0),
    f = strokeFlight(origin, flick, 0);
  assert.equal(push.variation, "push");
  assert.equal(flick.variation, "flick");
  assert.ok(p.spin < 0 && f.spin > 0);
  assert.ok(Math.abs(predictLanding(p).z) < 0.6);
  assert.ok(predictLanding(p).legal && predictLanding(f).legal);
  const counter = resolveContactStroke(
    shot("topspin"),
    c({ spin: 0.9, incoming: { x: 0, y: -0.3, z: 5.5 } }),
    0,
  );
  const normal = resolveContactStroke(shot("topspin"), c({ spin: 0 }), 0);
  assert.ok(counter.spinMultiplier! > normal.spinMultiplier!);
});
test("deep/wide attack consequences come from displacement, balance and recovery rather than accumulated bonuses", () => {
  const recovered = c({
    body: { x: 0.4, z: 2.9 },
    point: { x: 0.45, y: 1.2, z: 2.4 },
  });
  const reversing = c({
    body: { x: -0.4, z: 3.2, vx: -2.2, vz: 0.8, recovery: 0.3 },
    point: { x: 0.65, y: 1.2, z: 2.4 },
    after: 0.18,
  });
  assert.ok(
    reversing.displacement > recovered.displacement &&
      reversing.balance < recovered.balance,
  );
  assert.ok(reversing.maxPower < recovered.maxPower);
  const defensive = c({
    selected: "block",
    body: { x: 0, z: 2.9 },
    incoming: { x: 0, y: -1, z: 9 },
    spin: 1,
  });
  assert.ok(defensive.compatibility > 0.9);
  assert.ok(SHOT_TUNING.block.recovery < SHOT_TUNING.smash.recovery);
});
test("drop cannot absorb extreme pace as cleanly as a controlled ball, while lob buys real flight time", () => {
  const soft = c({ selected: "drop", incoming: { x: 0, y: 0, z: 3 } }),
    fast = c({ selected: "drop", incoming: { x: 0, y: -1, z: 12 } });
  assert.ok(fast.compatibility < soft.compatibility);
  const d = resolveContactStroke(shot("drop"), fast, 0);
  assert.ok(d.targetBias!.depth > 0);
  const lob = strokeFlight(
    neutral.point,
    resolveContactStroke(shot("lob"), c({ selected: "lob" }), 0),
    0,
  );
  const top = strokeFlight(
    neutral.point,
    resolveContactStroke(shot("topspin"), c(), 0),
    0,
  );
  assert.ok(lob.velocity.y > top.velocity.y);
  assert.ok(predictLanding(lob).legal);
});
test("high-resolution input timestamps and approach alignment agree independently of render frequency", () => {
  for (const fps of [30, 60, 120, 144]) {
    const event = 0.62345,
      frame = Math.floor(event * fps) / fps;
    assert.ok(
      Math.abs(
        inputSimulationTime(frame, frame * 1000, event * 1000, 1) - event,
      ) < 1e-12,
    );
    assert.ok(
      Math.abs(
        inputSimulationTime(frame * 0.15, frame * 1000, event * 1000, 0.15) -
          event * 0.15,
      ) < 1e-12,
    );
  }
  assert.equal(approachRadius(0), 19);
  assert.ok(approachRadius(0.3) > 19 && approachRadius(-0.1) < 19);
  const ctx = c();
  assert.equal(evaluatedTiming(-ctx.goodTolerance * 1.2, ctx).label, "EARLY");
  assert.equal(evaluatedTiming(ctx.goodTolerance * 1.2, ctx).label, "LATE");
});
test("all diagnostic feeds are reproducible and the alternating pattern changes actual depth", () => {
  const p = { x: 0, z: 2.9, yaw: 0, pitch: -0.28, stroke: null };
  for (const pattern of Object.keys(PRACTICE_FEEDS).filter(
    (x) => x !== "rally",
  ) as Exclude<keyof typeof PRACTICE_FEEDS, "rally">[]) {
    const m = new Match(77);
    m.practice = true;
    m.practicePattern = pattern;
    const feed = () => {
      m.newMatch();
      for (let i = 0; i < 300; i++) {
        m.update(STEP, p, { x: -0.25, y: 1.18, z: 2.42 });
        if (m.contact?.side === 1)
          return { velocity: { ...m.velocity }, spin: m.spin };
      }
      throw Error("missing feed");
    };
    assert.deepEqual(feed(), feed(), pattern);
  }
  const m = new Match(77);
  m.practice = true;
  m.practicePattern = "alternating";
  m.newMatch();
  const landings: number[] = [];
  for (let i = 0; i < 240 * 12 && landings.length < 2; i++) {
    m.update(STEP, p, { x: -0.25, y: 1.18, z: 2.42 });
    for (const e of m.drainEvents())
      if (e.kind === "paddle" && e.side === 1)
        landings.push(Math.abs(predictLanding(m).z));
  }
  assert.equal(landings.length, 2);
  assert.ok(landings[0] > landings[1] + 0.4);
});

test("CPU uses the shared physical evaluator to block fast topspin and attack high weak balls", () => {
  const receive = (fast: boolean) => {
    const m = new Match(44);
    m.difficulty = "expert";
    m.time = 1; // The fixture is already in flight after a receiver-side bounce.
    m.phase = "rally";
    m.lastHitter = 0;
    m.serveStage = 2;
    m.bounces = 1;
    m.position = { x: 0.08, y: fast ? 1.25 : 1.75, z: -1.75 };
    m.velocity = { x: 0, y: fast ? 0 : 0.4, z: fast ? -11 : -3 };
    m.spin = fast ? 1.2 : 0;
    const p = { x: 0, z: 2.9, yaw: 0, pitch: -0.28, stroke: null };
    for (let i = 0; i < 360; i++) {
      m.update(STEP, p, { x: -0.25, y: 1.18, z: 2.42 });
      for (const e of m.drainEvents())
        if (e.kind === "paddle" && e.side === 1)
          return { contact: m.contact!, context: m.lastAssessment[1]! };
    }
    throw Error("CPU did not return a reachable fixture");
  };
  const fast = receive(true),
    high = receive(false);
  assert.equal(fast.context.selected, "block");
  assert.equal(high.context.selected, "smash");
  assert.ok(fast.context.goodTolerance > high.context.goodTolerance);
  assert.ok(fast.context.reachable && high.context.reachable);
});
test("CPU cannot save an obviously unreachable wide attack with hidden reach or teleportation", () => {
  const m = new Match(44);
  m.difficulty = "expert";
  m.aiX = -1.6;
  m.phase = "rally";
  m.lastHitter = 0;
  m.serveStage = 2;
  m.bounces = 1;
  m.position = { x: 1.3, y: 1.15, z: -2.05 };
  m.velocity = { x: 2, y: -0.8, z: -10 };
  m.spin = 1;
  const p = { x: 0, z: 2.9, yaw: 0, pitch: -0.28, stroke: null };
  let hits = 0;
  for (let i = 0; i < 240; i++) {
    const old = m.aiX;
    m.update(STEP, p, { x: 0, y: 1, z: 2.4 });
    assert.ok(Math.abs(m.aiX - old) <= 3.1 * STEP + 1e-9);
    for (const e of m.drainEvents())
      if (e.kind === "paddle" && e.side === 1) hits++;
  }
  assert.equal(hits, 0);
  assert.equal(m.score[0], 1);
});

test("a controlled short drop is returnable from ready position but punishes an opponent driven deep", () => {
  const origin = { x: 0, y: 1.03, z: 1.05 };
  const context = c({
    selected: "drop",
    point: origin,
    body: { x: 0, z: 1.65 },
    incoming: { x: 0, y: 0, z: 3 },
  });
  const flight = strokeFlight(
    origin,
    resolveContactStroke(shot("drop"), context, 0),
    0,
  );
  assert.ok(predictLanding(flight).legal);
  const receive = (depth: number) => {
    const m = new Match(44);
    m.aiZ = depth;
    m.difficulty = "club";
    m.phase = "rally";
    m.lastHitter = 0;
    m.serveStage = 2;
    m.bounces = 0;
    m.position = { ...flight.position };
    m.velocity = { ...flight.velocity };
    m.spin = flight.spin;
    m.sideSpin = flight.sideSpin ?? 0;
    let hits = 0;
    for (let i = 0; i < 480; i++) {
      m.update(
        STEP,
        { x: 0, z: 1.65, yaw: 0, pitch: -0.6, stroke: null },
        { x: 0, y: 1, z: 2.4 },
      );
      for (const e of m.drainEvents())
        if (e.kind === "paddle" && e.side === 1) hits++;
      if (hits || m.phase === "point") break;
    }
    return { hits, m };
  };
  assert.equal(receive(-2.6).hits, 1, "the drop is not an automatic winner");
  const deep = receive(-3.8);
  assert.equal(deep.hits, 0);
  assert.deepEqual(deep.m.score, [1, 0]);
});
