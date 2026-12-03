import { test } from "node:test";
import assert from "node:assert/strict";
import { Match, STEP } from "../src/game/match.ts";
import type { PlayerFrame } from "../src/game/match.ts";
import { StrokeControl, WINDUP, timingQuality } from "../src/game/stroke.ts";
import type { Stroke, Spin } from "../src/game/stroke.ts";
import {
  strokeFlight,
  predictLanding,
  integrateFlight,
  bounceFlight,
  predictContact,
  aimTarget,
} from "../src/game/ball-physics.ts";
const held = { x: -0.29, y: 1.25, z: 1.89 };
const player = (): PlayerFrame => ({
  x: 0,
  z: 2.56,
  yaw: 0,
  pitch: -0.42,
  stroke: null,
});
const shot = (id = 1, at = 0, power = 0.5, spin: Spin = "topspin"): Stroke => ({
  id,
  releasedAt: at,
  power,
  spin,
  overcharge: 0,
  aim: { yaw: 0, pitch: -0.42, x: 0 },
});
function advance(m: Match, seconds: number, p = player()) {
  const events = [];
  for (let t = 0; t < seconds - 1e-8; t += STEP) {
    m.update(STEP, p, held);
    events.push(...m.drainEvents());
  }
  return events;
}
function serve(m: Match, spin: Spin = "topspin", power = 0.46) {
  const p = player();
  m.action(held);
  advance(m, 0.325, p);
  p.stroke = shot(1, m.time, power, spin);
  return { p, events: advance(m, 1.8, p) };
}
function incoming(m: Match, z = 1.8) {
  m.phase = "rally";
  m.lastHitter = 1;
  m.serveStage = 2;
  m.bounces = 1;
  m.position = { x: 0.08, y: 1.36, z };
  m.velocity = { x: 0, y: 0.1, z: 3 };
  m.spin = 0;
}
function timedRally(m: Match, seconds: number) {
  const p = player(),
    events = [];
  let id = 0,
    lastAt = -10;
  for (let t = 0; t < seconds; t += STEP) {
    if (m.phase === "rally" && m.lastHitter === 1) {
      const intercept = predictContact(m, Math.max(0.65, p.z - 0.5));
      if (intercept)
        p.x += Math.max(
          -1.65 * STEP,
          Math.min(1.65 * STEP, intercept.position.x - 0.1 - p.x),
        );
    }
    const cue = m.releaseIn(p);
    if (cue !== null && Math.abs(cue) < STEP && m.time - lastAt > 0.3) {
      lastAt = m.time;
      p.stroke = shot(++id, m.time, 0.5, "topspin");
    }
    m.update(STEP, p, held);
    events.push(...m.drainEvents());
  }
  return events;
}

test("holding a button only charges: a release produces exactly one stroke", () => {
  const c = new StrokeControl();
  c.begin(0, "mouse");
  assert.equal(c.shot, null);
  assert.equal(c.power(2), 0.88);
  assert.ok(c.overcharge(2) > 0);
  const s = c.release(0.35, "mouse", { yaw: 0, pitch: -0.42, x: 0 });
  assert.ok(s!.power >= 0.5);
  assert.equal(c.charging, false);
  assert.equal(c.release(0.5, "mouse", { yaw: 0, pitch: -0.42, x: 0 }), null);
});
test("charge source ownership and pause cancellation prevent phantom swings", () => {
  const c = new StrokeControl();
  c.begin(1, "mouse");
  assert.equal(c.release(1.3, "space", { yaw: 0, pitch: 0, x: 0 }), null);
  assert.equal(c.charging, true);
  c.cancel();
  assert.equal(c.release(2, "mouse", { yaw: 0, pitch: 0, x: 0 }), null);
  assert.equal(c.shot, null);
});
test("RMB creates backspin without overwriting the selected spin", () => {
  const c = new StrokeControl();
  c.selected = "topspin";
  c.begin(0, "right");
  const s = c.release(0.35, "right", { yaw: 0.1, pitch: -0.4, x: 0 });
  assert.equal(s?.spin, "backspin");
  assert.equal(c.selected, "topspin");
});
test("timing has a perfect zone and degrades toward the window edges", () => {
  assert.equal(timingQuality(0.02), 1);
  assert.ok(timingQuality(0.08) < 1);
  assert.ok(timingQuality(0.08) > timingQuality(0.13));
  assert.equal(timingQuality(0.2), 0);
});
test("topspin dips and backspin floats during actual flight", () => {
  const top = {
    position: { x: 0, y: 1.4, z: 1 },
    velocity: { x: 0, y: 2, z: -4 },
    spin: 1,
  };
  const flat = structuredClone(top),
    back = structuredClone(top);
  flat.spin = 0;
  back.spin = -1;
  for (let i = 0; i < 48; i++) {
    integrateFlight(top, STEP);
    integrateFlight(flat, STEP);
    integrateFlight(back, STEP);
  }
  assert.ok(top.position.y < flat.position.y);
  assert.ok(back.position.y > flat.position.y);
});
test("topspin kicks forward at the bounce; backspin checks its speed", () => {
  const top = {
    position: { x: 0, y: 0.78, z: 0 },
    velocity: { x: 0.3, y: -3, z: -4 },
    spin: 0.8,
  };
  const back = structuredClone(top);
  back.spin = -0.8;
  bounceFlight(top);
  bounceFlight(back);
  assert.ok(Math.abs(top.velocity.z) > 4);
  assert.ok(Math.abs(back.velocity.z) < 4);
  assert.ok(top.velocity.y > 0 && back.velocity.y > 0);
});
test("power affects speed while perfect high-power shots stay on target", () => {
  const origin = { x: 0, y: 1.35, z: 2.06 };
  const medium = strokeFlight(origin, shot(1, 0, 0.45, "flat"), 0),
    hard = strokeFlight(origin, shot(1, 0, 1, "flat"), 0);
  assert.ok(Math.abs(hard.velocity.z) > Math.abs(medium.velocity.z));
  assert.ok(predictLanding(hard).legal);
  assert.ok(
    Math.abs(predictLanding(hard).z - predictLanding(medium).z) < 0.002,
  );
  assert.ok(predictLanding(medium).legal);
});
test("mouse aim controls width and depth within table margins", () => {
  const origin = { x: 0, y: 1.35, z: 2.06 };
  const left = shot(),
    right = shot(),
    short = shot(),
    deep = shot();
  left.spin = right.spin = short.spin = deep.spin = "flat";
  left.aim.yaw = 0.2;
  right.aim.yaw = -0.2;
  short.aim.pitch = -0.6;
  deep.aim.pitch = 0.2;
  assert.ok(predictLanding(strokeFlight(origin, left, 0)).x < 0);
  assert.ok(predictLanding(strokeFlight(origin, right, 0)).x > 0);
  assert.ok(
    predictLanding(strokeFlight(origin, deep, 0)).z <
      predictLanding(strokeFlight(origin, short, 0)).z,
  );
  assert.equal(predictLanding(strokeFlight(origin, deep, 0)).legal, true);
});
test("mistiming changes the resulting ball trajectory instead of only a label", () => {
  const origin = { x: 0, y: 1.35, z: 2.06 };
  const early = strokeFlight(origin, shot(), -0.12),
    perfect = strokeFlight(origin, shot(), 0),
    late = strokeFlight(origin, shot(), 0.12);
  assert.ok(
    early.velocity.x < perfect.velocity.x &&
      late.velocity.x > perfect.velocity.x,
  );
  assert.ok(
    early.velocity.y < perfect.velocity.y &&
      late.velocity.y > perfect.velocity.y,
  );
});
test("a player who never releases cannot auto-serve or auto-return", () => {
  const m = new Match(),
    p = player();
  m.action(held);
  const events = advance(m, 1, p);
  assert.ok(!events.some((e) => e.kind === "paddle" && e.side === 0));
  assert.deepEqual(m.score, [0, 1]);
  const n = new Match();
  incoming(n);
  const misses = advance(n, 1.5, p);
  assert.ok(!misses.some((e) => e.kind === "paddle" && e.side === 0));
  assert.deepEqual(n.score, [0, 1]);
});
test("a correctly timed manual serve bounces on both halves and permits a CPU return or missed attempt", () => {
  const m = new Match();
  const { events } = serve(m);
  assert.ok(
    events.filter((e) => e.kind === "bounce").length >= 2,
    JSON.stringify(events),
  );
  assert.ok(
    events.some(
      (e) => (e.kind === "paddle" || e.kind === "whiff") && e.side === 1,
    ),
    JSON.stringify(events),
  );
  assert.ok(
    m.score[0] + m.score[1] <= 1,
    "the CPU return can finish a point after a successful serve",
  );
  assert.equal(m.feedback?.label, "PERFECT");
});
test("a mistimed serve is a fault, not an automatic corrected serve", () => {
  const m = new Match(),
    p = player();
  m.action(held);
  p.stroke = shot(1, 0);
  const events = advance(m, 1, p);
  assert.ok(events.some((e) => e.kind === "whiff"));
  assert.deepEqual(m.score, [0, 1]);
});
test("a correctly timed released paddle reverses a reachable ball", () => {
  const m = new Match(),
    p = player();
  incoming(m);
  advance(m, Math.max(0, (m.releaseIn(p) ?? 0) + 0.025 - WINDUP), p);
  p.stroke = shot(1, m.time);
  const events = advance(m, 0.1, p);
  assert.ok(events.some((e) => e.kind === "paddle" && e.side === 0));
  assert.ok(m.velocity.z < 0);
  assert.ok(m.feedback!.quality > 0.98);
});
test("an early released swing whiffs and cannot remain armed until the ball arrives", () => {
  const m = new Match(),
    p = player();
  incoming(m, 0.6);
  m.velocity.z = 5;
  p.stroke = shot(1, 0);
  const events = advance(m, 1.4, p);
  assert.ok(events.some((e) => e.kind === "whiff" && e.text === "TOO EARLY"));
  assert.ok(!events.some((e) => e.kind === "paddle" && e.side === 0));
});
test("a very late stroke cannot save a ball that has already passed", () => {
  const m = new Match(),
    p = player();
  incoming(m, 2.95);
  p.stroke = shot(1, 0);
  const events = advance(m, 0.4, p);
  assert.ok(!events.some((e) => e.kind === "paddle" && e.side === 0));
  assert.equal(m.feedback?.label, "TOO LATE");
});
test("a timed stroke still needs physical body reach", () => {
  const m = new Match(),
    p = player();
  incoming(m);
  m.position.x = -1.1;
  advance(m, Math.max(0, (m.releaseIn(p) ?? 0) + 0.025 - WINDUP), p);
  p.stroke = shot(1, m.time);
  const events = advance(m, 0.15, p);
  assert.ok(!events.some((e) => e.kind === "paddle" && e.side === 0));
  assert.equal(m.feedback?.label, "OUT OF REACH");
  assert.equal(m.feedback?.contact, false);
});
test("one released stroke cannot automatically return later balls", () => {
  const m = new Match(),
    p = player();
  incoming(m);
  advance(m, Math.max(0, (m.releaseIn(p) ?? 0) + 0.025 - WINDUP), p);
  p.stroke = shot(1, m.time);
  advance(m, 0.12, p);
  assert.equal(m.lastHitter, 0);
  incoming(m);
  const events = advance(m, 0.4, p);
  assert.ok(!events.some((e) => e.kind === "paddle" && e.side === 0));
});
test("correctly timed manual strokes can sustain a real rally", () => {
  const m = new Match(44);
  m.action(held);
  const events = timedRally(m, 8);
  assert.ok(
    events.filter((e) => e.kind === "paddle").length >= 6,
    JSON.stringify(events),
  );
  assert.ok(m.bestRally >= 4);
});
test("a second table bounce awards one point and Space can immediately start the next toss", () => {
  const m = new Match();
  incoming(m);
  m.position = { x: 0, y: 0.8, z: 0.7 };
  m.velocity = { x: 0, y: -1, z: 0 };
  advance(m, 0.1);
  assert.deepEqual(m.score, [0, 1]);
  assert.equal(m.pointText, "Double bounce");
  m.action(held);
  assert.equal(m.phase, "toss");
  assert.deepEqual(m.score, [0, 1]);
});
test("a shot that misses the table gives the receiver the point", () => {
  const m = new Match();
  m.phase = "rally";
  m.lastHitter = 0;
  m.serveStage = 2;
  m.bounces = 0;
  m.position = { x: 1.1, y: 0.81, z: -0.9 };
  m.velocity = { x: 0, y: -2, z: -2 };
  advance(m, 0.1);
  assert.deepEqual(m.score, [0, 1]);
  assert.equal(m.pointText, "Ball out");
});
test("net crossing remains swept at high power", () => {
  const m = new Match();
  m.phase = "rally";
  m.lastHitter = 0;
  m.serveStage = 2;
  m.position = { x: 0, y: 0.85, z: 0.06 };
  m.velocity = { x: 0, y: 0, z: -35 };
  advance(m, 0.01);
  assert.deepEqual(m.score, [0, 1]);
  assert.equal(m.pointText, "Into the net");
});
test("service rotates every two points, then every point at deuce", () => {
  for (const [score, expected] of [
    [[1, 0], 1],
    [[2, 0], 1],
    [[10, 9], 0],
    [[10, 10], 1],
  ] as const) {
    const m = new Match();
    incoming(m);
    m.score = [...score];
    m.position = { x: 0, y: 0.8, z: 0.7 };
    m.velocity = { x: 0, y: -1, z: 0 };
    advance(m, 0.1);
    assert.equal(m.server, expected);
  }
});
test("games require eleven and a two-point margin; best of three permits a rematch", () => {
  const m = new Match();
  incoming(m);
  m.score = [10, 10];
  m.position = { x: 0, y: 0.8, z: 0.7 };
  m.velocity = { x: 0, y: -1, z: 0 };
  advance(m, 0.1);
  assert.equal(m.phase, "point");
  incoming(m);
  m.score = [10, 11];
  m.games = [0, 1];
  m.position = { x: 0, y: 0.8, z: 0.7 };
  m.velocity = { x: 0, y: -1, z: 0 };
  advance(m, 0.1);
  assert.equal(m.phase, "match");
  assert.deepEqual(m.games, [0, 2]);
  m.action(held);
  assert.equal(m.phase, "ready");
  assert.deepEqual(m.score, [0, 0]);
});
test("a complete best-of-three still finishes when a player never swings", () => {
  const m = new Match(6),
    p = player();
  let points = 0;
  for (let i = 0; i < 240 * 180 && m.phase !== "match"; i++) {
    if (m.phase === "ready" || m.phase === "game") m.action(held);
    m.update(STEP, p, held);
    for (const e of m.drainEvents()) if (e.kind === "point") points++;
  }
  assert.equal(m.phase, "match");
  assert.deepEqual(m.games, [0, 2]);
  assert.equal(points, 22);
});
test("fixed-step spin and stroke outcomes match at 30 and 120 rendering FPS", () => {
  const a = new Match(42),
    b = new Match(42),
    pa = player(),
    pb = player();
  a.action(held);
  b.action(held);
  pa.stroke = shot(1, 0.325);
  pb.stroke = shot(1, 0.325);
  for (let i = 0; i < 60; i++) a.update(1 / 30, pa, held);
  for (let i = 0; i < 240; i++) b.update(1 / 120, pb, held);
  assert.deepEqual(a.score, b.score);
  assert.equal(a.phase, b.phase);
  assert.ok(Math.abs(a.position.y - b.position.y) < 1e-8);
  assert.ok(Math.abs(a.position.z - b.position.z) < 1e-8);
  assert.ok(Math.abs(a.spin - b.spin) < 1e-8);
});
test("the timing prediction includes spin-dependent bounces", () => {
  const flight = {
    position: { x: 0, y: 1.2, z: -0.5 },
    velocity: { x: 0, y: -1, z: 3.6 },
    spin: 0.7,
  };
  const forecast = predictContact(flight, 2.06);
  assert.ok(forecast);
  const actual = structuredClone(flight);
  let t = 0;
  for (; t < 2; t += STEP) {
    const prev = { ...actual.position };
    integrateFlight(actual, STEP);
    if (
      prev.y >= 0.78 &&
      actual.position.y < 0.78 &&
      Math.abs(actual.position.z) < 1.37
    ) {
      actual.position.y = 0.78;
      bounceFlight(actual);
    }
    if (actual.position.z >= 2.06) break;
  }
  assert.ok(Math.abs(forecast!.after - t) < 0.02);
});

test("pausing cancels a charge but preserves an already released shot", () => {
  const c = new StrokeControl();
  c.begin(0, "space");
  const released = c.release(0.325, "space", { yaw: 0, pitch: -0.42, x: 0 });
  c.cancelCharge();
  assert.equal(c.shot, released);
  assert.equal(c.charging, false);
  c.begin(1, "mouse");
  c.cancelCharge();
  assert.equal(c.charging, false);
  assert.equal(c.release(2, "mouse", { yaw: 0, pitch: 0, x: 0 }), null);
});
test("aim is locked at release instead of tracking the mouse after the swing", () => {
  const c = new StrokeControl(),
    aim = { yaw: 0.2, pitch: -0.42, x: 0 };
  c.begin(0, "mouse");
  const s = c.release(0.35, "mouse", aim)!;
  aim.yaw = -0.2;
  assert.equal(s.aim.yaw, 0.2);
});
test("overcharging changes accuracy and loft instead of merely changing the meter", () => {
  const clean = shot(),
    unstable = shot();
  unstable.overcharge = 1;
  const origin = { x: 0, y: 1.35, z: 2.06 };
  const a = strokeFlight(origin, clean, 0.1),
    b = strokeFlight(origin, unstable, 0.1);
  assert.notEqual(a.velocity.x, b.velocity.x);
  assert.ok(b.velocity.y > a.velocity.y);
});

test("the AI steps in to receive a checking backspin serve", () => {
  const m = new Match(7);
  const { p, events } = serve(m, "backspin", 0.46);
  events.push(...advance(m, 0.5, p));
  assert.ok(m.aiZ <= -1.3);
  assert.ok(
    events.some(
      (e) => (e.kind === "paddle" || e.kind === "whiff") && e.side === 1,
    ),
    JSON.stringify(events),
  );
});

test("spin changes the arc while perfect drives share their aimed landing", () => {
  const origin = { x: 0, y: 1.35, z: 2.06 };
  const paths = ["topspin", "flat", "backspin"].map((spin) => {
    const f = strokeFlight(origin, shot(1, 0, 0.5, spin as Spin), 0);
    let peak = f.position.y;
    for (let i = 0; i < 300; i++) {
      integrateFlight(f, STEP);
      peak = Math.max(peak, f.position.y);
      if (f.position.y < 0.78) break;
    }
    return {
      peak,
      landing: predictLanding(
        strokeFlight(origin, shot(1, 0, 0.5, spin as Spin), 0),
      ),
    };
  });
  for (const p of paths) {
    assert.ok(p.peak < 1.85);
    assert.ok(p.landing.legal, JSON.stringify(p));
  }
  assert.ok(Math.abs(paths[0].landing.z - paths[2].landing.z) < 0.002);
});

test("short checking balls can be returned after stepping in before a double bounce", () => {
  const m = new Match(),
    p = player();
  p.z = 1.4;
  incoming(m, 0.75);
  m.position.y = 1.02;
  m.velocity = { x: 0, y: 0.35, z: 1.25 };
  m.spin = -0.45;
  let released = false;
  const events = [];
  for (let i = 0; i < 240; i++) {
    const cue = m.releaseIn(p);
    if (!released && cue !== null && cue <= STEP && cue >= -STEP) {
      p.stroke = shot(91, m.time, 0.5, "flat");
      released = true;
    }
    m.update(STEP, p, held);
    events.push(...m.drainEvents());
    if (m.lastHitter === 0) break;
  }
  assert.ok(released);
  assert.ok(
    events.some((e) => e.kind === "paddle" && e.side === 0),
    JSON.stringify(events),
  );
  assert.ok(m.contact!.position.z < 1.5);
});

test("reach allows deep fore/aft contacts but still rejects a wide miss", () => {
  const m = new Match(),
    p = player();
  const reach = m as unknown as { canReach(side: 0, p: PlayerFrame): boolean };
  m.position = { x: 0.08, y: 1.1, z: p.z - 0.5 };
  assert.ok(reach.canReach(0, p));
  m.position.z = p.z + 0.4;
  assert.ok(reach.canReach(0, p));
  m.position.x = 2;
  assert.equal(reach.canReach(0, p), false);
  assert.equal(m.aiZ, -2.9);
});
