import { test } from "node:test";
import assert from "node:assert/strict";
import { CPU_CONFIG } from "../src/game/balance.ts";
import { chooseCPURecipe, cpuTimingError } from "../src/game/cpu.ts";
import { evaluateContact } from "../src/game/contact-evaluation.ts";
import { FootworkMotor } from "../src/player/footwork.ts";
import { contactBodyTarget } from "../src/game/contact-evaluation.ts";
import { StrokeControl } from "../src/game/stroke.ts";
import { Match, STEP, type Difficulty } from "../src/game/match.ts";

const context = (overrides = {}) =>
  evaluateContact({
    side: 1,
    selected: "topspin",
    point: { x: 0, y: 1.25, z: -2 },
    incoming: { x: 0, y: -0.2, z: -4.5 },
    spin: 0.1,
    sideSpin: 0,
    body: { x: 0, z: -2.5 },
    after: 0.4,
    preparation: 0.6,
    charge: 0.4,
    ...overrides,
  });
const levels = Object.keys(CPU_CONFIG) as Difficulty[];
test("exactly three human-style CPU levels use mostly topspin with neutral variety", () => {
  assert.deepEqual(levels, ["beginner", "club", "expert"]);
  for (const level of levels) {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) {
      const shot = chooseCPURecipe(
        context(),
        level,
        2.6,
        -2.5,
        (i + 0.5) / 1000,
      );
      counts[shot] = (counts[shot] ?? 0) + 1;
    }
    assert.ok(
      counts.topspin >= 500 && counts.topspin <= 700,
      JSON.stringify({ level, counts }),
    );
    assert.ok(counts.chop > 0 && counts.block > 0);
    assert.equal(counts.smash, undefined);
    assert.ok(counts.lob >= 20);
    assert.equal(counts.drop, undefined);
  }
  assert.ok(
    CPU_CONFIG.beginner.reaction > CPU_CONFIG.club.reaction &&
      CPU_CONFIG.club.reaction > CPU_CONFIG.expert.reaction,
  );
  assert.ok(
    CPU_CONFIG.beginner.charge < CPU_CONFIG.club.charge &&
      CPU_CONFIG.club.charge < CPU_CONFIG.expert.charge,
  );
});
test("special shots answer observable opportunities, not a scripted rally count", () => {
  const fast = context({ incoming: { x: 0, y: 0, z: -10 } });
  const high = context({
    point: { x: 0, y: 1.7, z: -2 },
    incoming: { x: 0, y: 0, z: -3 },
  });
  const short = context({
    point: { x: 0, y: 1.05, z: -1.1 },
    body: { x: 0, z: -1.65 },
    spin: -0.8,
  });
  assert.equal(chooseCPURecipe(fast, "expert", 2.6, -2.5, 0.2), "block");
  assert.equal(chooseCPURecipe(high, "expert", 2.6, -2.5, 0.7), "smash");
  assert.equal(chooseCPURecipe(high, "beginner", 2.6, -2.5, 0.7), "chop");
  assert.equal(chooseCPURecipe(short, "club", 2.6, -1.65, 0.2), "chop");
  const touch = context({
    point: { x: 0, y: 1.1, z: -1.1 },
    body: { x: 0, z: -1.65 },
  });
  assert.equal(chooseCPURecipe(touch, "expert", 3.3, -1.65, 0.1), "drop");
  assert.equal(chooseCPURecipe(touch, "expert", 2, -1.65, 0.1), "topspin");
  // Early travel distance is not an emergency when there is time to recover.
  const early = { ...context(), balance: 0.4, displacement: 1.2, after: 0.65 };
  assert.equal(chooseCPURecipe(early, "club", 2.6, -3.3, 0.1), "topspin");
  assert.equal(
    chooseCPURecipe({ ...early, after: 0.1 }, "club", 2.6, -3.3, 0.1),
    "lob",
  );
});
test("actual CPU contacts across seeded rallies do not collapse into topspin-only play", (t) => {
  const player = { x: 0, z: 2.6, yaw: 0, pitch: -0.42, stroke: null };
  for (const level of levels) {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 60; i++) {
      const match = new Match(i * 7919 + 12345);
      match.difficulty = level;
      match.time = 1;
      match.phase = "rally";
      match.lastHitter = 0;
      match.serveStage = 2;
      match.bounces = 1;
      match.position = { x: 0.05, y: 1.28, z: -1.75 };
      match.velocity = { x: 0, y: 0, z: -4.5 };
      match.spin = 0.15;
      for (let step = 0; step < 240; step++) {
        match.update(STEP, player, { x: 0, y: 1.2, z: 2.1 });
        if (match.contact?.side === 1) {
          const recipe = match.lastAssessment[1]!.selected;
          counts[recipe] = (counts[recipe] ?? 0) + 1;
          break;
        }
        if (match.phase === "point") break;
      }
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    t.diagnostic(level + " · " + JSON.stringify(counts));
    assert.ok(total >= 40, JSON.stringify({ level, counts }));
    assert.ok(
      counts.topspin / total >= 0.4 && counts.topspin / total <= 0.75,
      JSON.stringify({ level, counts }),
    );
    assert.ok(
      (counts.block ?? 0) + (counts.chop ?? 0) > 0,
      JSON.stringify({ level, counts }),
    );
  }
});

test("higher levels return more wide pressure balls within the same physical reach rules", () => {
  const results: number[] = [];
  for (const level of levels) {
    let returns = 0;
    for (const x of [0.4, 0.55, 0.7])
      for (const lateral of [1.8, 2.2, 2.6])
        for (const pace of [4, 5, 6]) {
          const m = new Match(44);
          m.difficulty = level;
          m.time = 1;
          m.phase = "rally";
          m.lastHitter = 0;
          m.serveStage = 2;
          m.bounces = 1;
          m.position = { x, y: 1.4, z: -0.9 };
          m.velocity = { x: lateral, y: 0.1, z: -pace };
          for (let i = 0; i < 240; i++) {
            m.update(
              STEP,
              { x: 0, z: 2.6, yaw: 0, pitch: -0.42, stroke: null },
              { x: 0, y: 1.2, z: 2.1 },
            );
            if (m.contact?.side === 1) {
              returns++;
              break;
            }
            if (m.phase === "point") break;
          }
        }
    results.push(returns);
  }
  assert.ok(
    results[0] < results[1] && results[1] < results[2],
    JSON.stringify(results),
  );
  assert.ok(
    results[2] < 27,
    "expert must still concede reachable-limit winners",
  );
});

/** Imperfect quick returns with real bounded footwork, not a perfect-contact bot. */
function playImperfect(level: Difficulty, seed: number, seconds = 180) {
  const m = new Match(seed);
  m.difficulty = level;
  const motor = new FootworkMotor(),
    control = new StrokeControl();
  const p = {
    x: 0,
    z: 2.6,
    vx: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.36,
    stroke: null as ReturnType<typeof control.tap> | null,
    selected: "topspin" as const,
  };
  const errors = [
    -0.05, 0.025, -0.03, 0.06, 0.012, -0.02, 0.04, -0.045, 0.095, -0.065,
  ];
  const result = {
    mine: 0,
    theirs: 0,
    whiffs: 0,
    returns: 0,
    counts: {} as Record<string, number>,
    winner: null as number | null,
  };
  let planned = "",
    attempted = false,
    error = 0,
    index = seed % 8;
  for (let i = 0; i < 240 * seconds; i++) {
    const target = m.plannedPlayerContact();
    Object.assign(
      p,
      motor.step(
        p,
        target ? contactBodyTarget(target, 0) : { x: 0, z: 2.6 },
        STEP,
        0,
        1,
        m.recoveryRemaining(0) > 0,
      ),
      { vx: motor.velocity.x, vz: motor.velocity.z },
    );
    const held = { x: p.x - 0.25, y: 1.18, z: p.z - 0.48 };
    if (m.phase === "ready")
      m.action(held, control.tap(m.inputClock, "topspin", p));
    if (m.phase === "game" && m.phaseTime > 1.7) m.action(held);
    const flight = `${m.rallyId}:${m.rally}`;
    if (m.phase === "rally" && m.lastHitter === 1) {
      if (flight !== planned) {
        planned = flight;
        attempted = false;
        error = errors[index++ % errors.length];
      }
      const cue = m.releaseIn(p, 0.04);
      if (!attempted && cue !== null && cue <= -error && cue > -0.2) {
        p.stroke = control.tap(m.inputClock, "topspin", p);
        attempted = true;
      }
    }
    m.update(STEP, p, held);
    p.stroke = null;
    for (const e of m.drainEvents()) {
      if (e.kind === "point") {
        if (e.side === 0) result.mine++;
        else result.theirs++;
      }
      if (e.kind === "whiff" && e.side === 1) result.whiffs++;
      if (
        e.kind === "paddle" &&
        e.side === 1 &&
        m.contact?.strokeType !== "serve"
      ) {
        const recipe = m.lastAssessment[1]!.selected;
        result.counts[recipe] = (result.counts[recipe] ?? 0) + 1;
        result.returns++;
      }
    }
    if (m.phase === "match") break;
  }
  result.winner = m.phase === "match" ? m.winner : null;
  return result;
}
test("Beginner loses points to imperfect player timing and shows regular non-topspin variety", (t) => {
  const rates: number[] = [];
  for (const level of levels) {
    const sum = {
      mine: 0,
      theirs: 0,
      whiffs: 0,
      returns: 0,
      counts: {} as Record<string, number>,
    };
    for (const seed of [44, 7319, 19071, 5921, 4103, 8831]) {
      const r = playImperfect(level, seed);
      for (const key of ["mine", "theirs", "whiffs", "returns"] as const)
        sum[key] += r[key];
      for (const [recipe, count] of Object.entries(r.counts))
        sum.counts[recipe] = (sum.counts[recipe] ?? 0) + count;
    }
    const rate = sum.mine / (sum.mine + sum.theirs);
    rates.push(rate);
    t.diagnostic(
      level + " imperfect player · " + JSON.stringify({ ...sum, rate }),
    );
    assert.ok(sum.whiffs > 0 && sum.mine > 0 && sum.theirs > 0);
    assert.ok(sum.counts.topspin / sum.returns < 0.75);
    assert.ok(
      sum.counts.chop > 5 && sum.counts.block > 5 && sum.counts.lob > 5,
    );
  }
  assert.ok(rates[0] > 0.55 && rates[0] < 0.85, JSON.stringify(rates));
  assert.ok(
    rates[0] > rates[1] + 0.15 && rates[1] > rates[2] + 0.08,
    JSON.stringify(rates),
  );
});
test("CPU timing mistakes exceed the real contact window and decline by difficulty", () => {
  const c = context(),
    misses: number[] = [];
  for (const level of levels) {
    let missed = 0;
    for (let i = 0; i < 1000; i++)
      if (
        Math.abs(cpuTimingError(c, level, 0.6, (i + 0.5) / 1000, 0.5)) >
        c.missTolerance
      )
        missed++;
    misses.push(missed);
  }
  assert.ok(misses[0] > 200 && misses[0] > misses[1] && misses[1] > misses[2]);
});
test("a missed CPU stroke cannot retry contact or score a point twice", () => {
  let observed = false;
  for (let seed = 1; seed < 100 && !observed; seed++) {
    const m = new Match(seed * 7919);
    m.time = 1;
    m.phase = "rally";
    m.lastHitter = 0;
    m.serveStage = 2;
    m.bounces = 1;
    m.position = { x: 0.05, y: 1.28, z: -1.75 };
    m.velocity = { x: 0, y: 0, z: -4.5 };
    m.spin = 0.15;
    let whiffs = 0,
      hits = 0;
    for (let i = 0; i < 240; i++) {
      m.update(
        STEP,
        { x: 0, z: 2.6, yaw: 0, pitch: -0.42, stroke: null },
        { x: 0, y: 1.2, z: 2.1 },
      );
      for (const e of m.drainEvents()) {
        if (e.side === 1 && e.kind === "whiff") whiffs++;
        if (e.side === 1 && e.kind === "paddle") hits++;
      }
      if (m.phase === "point") break;
    }
    if (whiffs) {
      observed = true;
      assert.equal(whiffs, 1);
      assert.equal(hits, 0);
      assert.deepEqual(m.score, [1, 0]);
    }
  }
  assert.ok(observed, "the fixture must exercise a genuine missed attempt");
});

test("an imperfectly timed player can finish and win complete Beginner matches", (t) => {
  let wins = 0;
  for (const seed of [44, 7319, 19071]) {
    const result = playImperfect("beginner", seed, 450);
    t.diagnostic(
      JSON.stringify({
        seed,
        winner: result.winner,
        playerPoints: result.mine,
        cpuPoints: result.theirs,
      }),
    );
    if (result.winner === 0) wins++;
  }
  assert.ok(wins >= 2, `imperfect player won only ${wins}/3 beginner matches`);
});
