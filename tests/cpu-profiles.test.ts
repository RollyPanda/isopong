import { test } from "node:test";
import assert from "node:assert/strict";
import { CPU_CONFIG } from "../src/game/balance.ts";
import { chooseCPURecipe } from "../src/game/cpu.ts";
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
      counts.topspin >= 750 && counts.topspin <= 900,
      JSON.stringify({ level, counts }),
    );
    assert.ok(counts.chop > 0 && counts.block > 0);
    assert.equal(counts.smash, undefined);
    assert.equal(counts.lob, undefined);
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
  assert.equal(chooseCPURecipe(high, "beginner", 2.6, -2.5, 0.7), "topspin");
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
test("actual CPU contacts across seeded rallies retain a topspin majority on every level", (t) => {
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
    assert.ok(total >= 50, JSON.stringify({ level, counts }));
    assert.ok(
      counts.topspin / total >= 0.65,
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

test("all three levels sustain legal predominantly-topspin rallies against bounded timed returns", (t) => {
  for (const level of levels) {
    const counts: Record<string, number> = {};
    let legal = 0,
      total = 0,
      best = 0;
    for (const seed of [44, 7319, 19071]) {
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
      for (let i = 0; i < 240 * 60; i++) {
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
        const cue = m.releaseIn(p, 0.04);
        if (
          m.phase === "rally" &&
          m.lastHitter === 1 &&
          cue !== null &&
          cue >= -STEP &&
          cue < STEP
        )
          p.stroke = control.tap(m.inputClock, "topspin", p);
        m.update(STEP, p, held);
        p.stroke = null;
        for (const event of m.drainEvents())
          if (
            event.kind === "paddle" &&
            event.side === 1 &&
            m.contact?.strokeType !== "serve"
          ) {
            const recipe = m.lastAssessment[1]!.selected;
            counts[recipe] = (counts[recipe] ?? 0) + 1;
            total++;
            if (m.predictedLanding?.legal) legal++;
          }
        best = Math.max(best, m.bestRally);
      }
    }
    t.diagnostic(
      level + " rallies · " + JSON.stringify({ counts, total, legal, best }),
    );
    assert.ok(
      total >= 80 && best >= 20,
      JSON.stringify({ level, total, best }),
    );
    assert.ok(
      counts.topspin / total >= 0.65 && legal / total >= 0.95,
      JSON.stringify({ level, counts, total, legal }),
    );
  }
});
