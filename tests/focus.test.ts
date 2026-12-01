import { test } from "node:test";
import assert from "node:assert/strict";
import { FocusShot, RallyFocusAvailability } from "../src/game/focus.ts";
import {
  FOCUS_CONFIG,
  FOOTWORK_CONFIG,
  SHOT_KEYS,
} from "../src/game/balance.ts";
import { StrokeControl } from "../src/game/stroke.ts";
import type { Stroke } from "../src/game/stroke.ts";
import { Match, STEP } from "../src/game/match.ts";
import type { PlayerFrame } from "../src/game/match.ts";
import { FootworkMotor, predictFootwork } from "../src/player/footwork.ts";
import { strokeFlight, predictLanding } from "../src/game/ball-physics.ts";
const aim = { yaw: 0, pitch: -0.28, x: 0 };
function charged(id = 1): Stroke {
  return {
    id,
    releasedAt: 0,
    power: 0.8,
    spin: "topspin",
    kind: "power",
    preparedFor: 0.4,
    overcharge: 0,
    aim,
    startup: 0.055,
    recipe: "topspin",
  };
}
function activate(f: FocusShot) {
  f.beginCharge();
  f.updateReal(0.4);
  assert.ok(f.tryActivate(charged(), 0, true));
}
test("Focus activation requires a charged, timed, reachable stroke and never consumes quick/invalid attempts", () => {
  for (const failure of ["quick", "timing", "reach", "charge"]) {
    const f = new FocusShot();
    f.beginCharge();
    f.updateReal(failure === "charge" ? 0.05 : 0.4);
    const shot = charged();
    if (failure === "quick") shot.kind = "quick";
    assert.equal(
      f.tryActivate(shot, failure === "timing" ? 0.4 : 0, failure !== "reach"),
      false,
    );
    assert.ok(f.availability.available(0));
    assert.equal(f.state, "READY");
  }
});
test("Focus states slow smoothly, count real time, confirm once and restore before recovery", () => {
  const f = new FocusShot();
  activate(f);
  assert.equal(f.state, "ACTIVATING");
  f.updateReal(0.04);
  assert.ok(f.timeScale > 0.15 && f.timeScale < 1);
  f.updateReal(0.04);
  assert.equal(f.state, "AIMING");
  assert.equal(f.timeScale, 0.15);
  f.setTarget({ ...aim, yaw: 0.2 });
  f.updateReal(0.6);
  assert.ok(Math.abs(f.remaining - 0.6) < 1e-9);
  assert.ok(f.confirm());
  assert.equal(f.confirm(), false);
  const command = f.takeExecution();
  assert.equal(command?.target.yaw, 0.2);
  assert.ok(command!.stroke.power > 0.8);
  assert.equal(command!.stroke.spinMultiplier, FOCUS_CONFIG.spinMultiplier);
  assert.equal(f.takeExecution(), null);
  f.contactCompleted();
  f.updateReal(0.08);
  assert.ok(f.timeScale > 0.15 && f.timeScale < 1);
  f.updateReal(0.11);
  assert.equal(f.state, "RECOVERY");
  f.updateReal(0.5);
  assert.equal(f.state, "UNAVAILABLE");
  f.resetRally(7);
  assert.equal(f.state, "READY");
  assert.ok(f.availability.available(0));
});
test("Focus auto-confirms at 1.2 real seconds independently of slow simulation time", () => {
  const f = new FocusShot();
  activate(f);
  f.updateReal(0.08);
  for (let i = 0; i < 120; i++) f.updateReal(0.01);
  assert.equal(f.state, "EXECUTING");
  assert.equal(f.remaining, 0);
  assert.ok(f.takeExecution());
});
test("availability is replaceable and per-player, per-rally", () => {
  const policy = new RallyFocusAvailability(1);
  assert.ok(policy.consume(0));
  assert.ok(!policy.consume(0));
  assert.ok(policy.consume(1));
  policy.newRally();
  assert.ok(policy.available(0) && policy.available(1));
  const meter = {
    value: 1,
    available() {
      return this.value > 0;
    },
    consume() {
      if (!this.value) return false;
      this.value--;
      return true;
    },
    newRally() {},
  };
  const f = new FocusShot(FOCUS_CONFIG, meter);
  activate(f);
  assert.equal(meter.value, 0);
  f.resetRally();
  assert.equal(f.state, "UNAVAILABLE");
});
test("dedicated shot keys have distinct physical profiles, with no three-spin selection", () => {
  assert.deepEqual(Object.keys(SHOT_KEYS), [
    "Space",
    "KeyE",
    "KeyQ",
    "KeyC",
    "KeyB",
    "KeyX",
  ]);
  const control = new StrokeControl(),
    origin = { x: 0, y: 1.3, z: 2 };
  const flights = Object.values(SHOT_KEYS).map((recipe) => {
    const shot = control.tap(0, recipe, aim);
    return { recipe, shot, flight: strokeFlight(origin, shot, 0) };
  });
  const drop = flights.find((x) => x.recipe === "drop")!,
    lob = flights.find((x) => x.recipe === "lob")!,
    smash = flights.find((x) => x.recipe === "smash")!,
    top = flights[0];
  assert.ok(Math.abs(predictLanding(drop.flight).z) < 0.5);
  assert.ok(lob.flight.velocity.y > top.flight.velocity.y);
  assert.ok(
    Math.abs(smash.flight.velocity.z) > Math.abs(top.flight.velocity.z),
  );
  for (const { flight } of flights) assert.ok(predictLanding(flight).legal);
});
test("automatic footwork predicts spin/bounces, respects speed/acceleration and can still lose unreachable shots", () => {
  for (const spin of [-0.7, 0, 0.7])
    for (const power of [0.25, 0.5, 0.9])
      for (const yaw of [-0.17, 0, 0.17]) {
        const body = { x: 0, z: 2.9 },
          flight = strokeFlight(
            { x: 0, y: 1.3, z: -2 },
            {
              ...charged(),
              power,
              aim: { ...aim, yaw },
              spin: spin < 0 ? "backspin" : spin > 0 ? "topspin" : "flat",
              recipe: undefined,
              sideSpin: 0.2,
            },
            0,
          );
        const intercept = predictFootwork(flight, body, 0, 1);
        assert.ok(intercept, JSON.stringify({ spin, power, yaw, flight }));
        assert.ok(intercept!.ball.z > 0 && intercept!.body.z >= 1.6);
      }
  const motor = new FootworkMotor(),
    start = { x: 0, z: 2.9 };
  let p = start;
  for (let i = 0; i < 60; i++) {
    const before = p;
    p = motor.step(p, { x: 2, z: 1.7 }, 1 / 120, 0);
    assert.ok(
      Math.abs(p.x - before.x) <=
        FOOTWORK_CONFIG.maximumLateralSpeed / 120 + 1e-9,
    );
    assert.ok(
      Math.abs(motor.velocity.x) <= FOOTWORK_CONFIG.maximumLateralSpeed,
    );
  }
  assert.ok(p.x > 0 && p.x < 2);
  const velocity = motor.velocity.x;
  motor.step(p, { x: -2, z: 2.9 }, 1 / 120, 0);
  assert.ok(motor.velocity.x > 0 && motor.velocity.x < velocity);
  const impossible = predictFootwork(
    {
      position: { x: 1.5, y: 1.05, z: 1.6 },
      velocity: { x: 4, y: -1, z: 9 },
      spin: 0,
    },
    start,
    0,
    0,
  );
  assert.ok(!impossible || !impossible.feasible);
});
function focusRally(autoConfirm: boolean) {
  const m = new Match(44),
    motor = new FootworkMotor(),
    focus = new FocusShot(),
    control = new StrokeControl();
  m.practice = true;
  m.newMatch();
  focus.resetRally(m.rallyId);
  let p: PlayerFrame = { x: 0, z: 2.9, yaw: 0, pitch: -0.28, stroke: null },
    target = { x: 0, z: 2.75 },
    predictionClock = 0,
    activated = false,
    focusHits = 0,
    cpuAfter = 0,
    elapsed = 0,
    started = false,
    confirmed = false;
  const held = { x: -0.25, y: 1.18, z: 2.42 };
  for (let i = 0; i < 120 * 14; i++) {
    const realDt = 1 / 120;
    focus.updateReal(realDt);
    const execution = focus.takeExecution();
    if (execution) {
      assert.ok(
        m.commitFocus(
          execution.activationId,
          execution.rallyId,
          execution.stroke,
          p,
        ),
      );
      assert.equal(
        m.commitFocus(
          execution.activationId,
          execution.rallyId,
          execution.stroke,
          p,
        ),
        false,
      );
    }
    const simDt = m.limitSimulationDt(realDt * focus.timeScale);
    predictionClock += simDt;
    if (predictionClock > 0.1) {
      predictionClock = 0;
      const hit =
        m.phase === "rally" && m.lastHitter === 1
          ? predictFootwork(
              {
                position: { ...m.position },
                velocity: { ...m.velocity },
                spin: m.spin,
                sideSpin: m.sideSpin,
              },
              p,
              0,
              m.isServe ? 2 - m.serveStage : m.bounces === 1 ? 0 : 1,
            )
          : null;
      target = hit?.body ?? { x: 0, z: 2.75 };
    }
    const next = motor.step(p, target, simDt, 0);
    p = { ...p, ...next };
    const cue = m.releaseIn(p);
    if (!activated && !started && cue !== null && cue > 0.38) {
      focus.beginCharge();
      control.begin(m.time, "mouse");
      started = true;
    }
    if (
      started &&
      !activated &&
      cue !== null &&
      Math.abs(cue) < 0.025 &&
      focus.chargeDuration > 0.3
    ) {
      const shot = control.release(m.time, "mouse", aim)!;
      const e = m.focusEligibility(p, shot);
      if (focus.tryActivate(shot, e.error, e.reachable)) {
        assert.ok(m.reserveFocus(focus.command!.activationId, p, shot));
        activated = true;
        control.shot = null;
        elapsed = 0;
      } else {
        started = false;
        control.cancel();
      }
    }
    if (activated && focus.aiming) {
      elapsed += realDt;
      focus.setTarget({ ...aim, yaw: 0.06 });
      if (!autoConfirm && elapsed > 0.35) {
        assert.ok(focus.confirm());
        confirmed = true;
      }
    }
    p.stroke = control.shot;
    m.update(simDt, p, held);
    for (const event of m.drainEvents())
      if (event.kind === "paddle") {
        if (event.side === 0 && m.contact?.focusId) {
          focusHits++;
          focus.contactCompleted();
        } else if (event.side === 1 && focusHits) cpuAfter++;
      }
    if (focusHits && cpuAfter) break;
  }
  return { activated, focusHits, cpuAfter, confirmed, m, focus };
}
test("Focus Shot plays in a CPU rally, preserves single contact/scoring and remains returnable", () => {
  const r = focusRally(false);
  assert.ok(r.activated);
  assert.ok(r.confirmed);
  assert.equal(r.focusHits, 1);
  assert.ok(r.cpuAfter > 0);
  assert.deepEqual(r.m.score, [0, 0]);
});
test("Focus timeout executes once in a real CPU rally without a missed-return score", () => {
  const r = focusRally(true);
  assert.ok(r.activated);
  assert.equal(r.focusHits, 1);
  assert.ok(r.cpuAfter > 0);
  assert.deepEqual(r.m.score, [0, 0]);
});

test("dedicated Focus trigger needs no charge, preserves invalid availability and rejects duplicate activation", () => {
  const f = new FocusShot();
  assert.equal(f.tryTrigger(charged(), false), false);
  assert.ok(f.availability.available(0));
  assert.ok(f.tryTrigger(charged(), true));
  assert.equal(f.state, "ACTIVATING");
  assert.equal(f.tryTrigger(charged(), true), false);
  f.updateReal(0.08);
  f.confirm();
  assert.ok(f.takeExecution());
  assert.equal(f.takeExecution(), null);
});

test("Z arms Focus without slowing or spending availability; bad timing cannot activate it", () => {
  const f = new FocusShot();
  assert.ok(f.arm());
  f.updateReal(0.5);
  assert.equal(f.timeScale, 1);
  assert.ok(f.availability.available(0));
  assert.equal(f.command, null);
  assert.equal(f.activateArmed(charged(), 0.2, 0.055, true), false);
  assert.ok(f.availability.available(0));
  assert.equal(f.state, "READY");
  assert.ok(f.arm());
  assert.ok(f.activateArmed(charged(), 0.012, 0.055, true));
  assert.equal(f.command?.stroke.timingError, 0.012);
  assert.ok(!f.availability.available(0));
});

test("armed Focus rejects quick and insufficiently charged returns without spending a use", () => {
  for (const preparedFor of [0, 0.05, FOCUS_CONFIG.minimumCharge - 0.001]) {
    const f = new FocusShot();
    assert.ok(f.arm());
    f.updateReal(1);
    const shot = {
      ...charged(),
      preparedFor,
      kind: preparedFor < 0.16 ? ("quick" as const) : ("power" as const),
    };
    assert.equal(f.activateArmed(shot, 0, 0.055, true), false);
    assert.ok(f.availability.available(0));
    assert.equal(f.state, "READY");
    assert.equal(f.command, null);
  }
});

test("Focus cannot be triggered before an opponent hit or after its opening window", () => {
  const m = new Match(44),
    p: PlayerFrame = { x: 0, z: 2.9, yaw: 0, pitch: -0.28, stroke: null };
  assert.equal(m.earlyFocusEligibility(p), false);
  m.practice = true;
  m.newMatch();
  for (let i = 0; i < 1000 && m.contact?.side !== 1; i++)
    m.update(1 / 240, p, { x: -0.25, y: 1.18, z: 2.42 });
  assert.ok(m.earlyFocusEligibility(p));
  m.time = m.contact!.at + FOCUS_CONFIG.opponentShotWindow + 0.01;
  assert.equal(m.earlyFocusEligibility(p), false);
});

test("armed Focus requires a correctly timed stroke and preserves its original error through aiming", () => {
  for (const timeout of [false, true]) {
    const m = new Match(44),
      focus = new FocusShot(),
      control = new StrokeControl(),
      motor = new FootworkMotor();
    m.practice = true;
    m.newMatch();
    focus.resetRally(m.rallyId);
    let p: PlayerFrame = {
        x: 0,
        z: 2.9,
        yaw: 0,
        pitch: -0.28,
        stroke: null,
        selected: "topspin",
      },
      armed = false,
      activated = false,
      aimed = 0,
      hits = 0,
      cpuAfter = 0,
      releaseError = 0;
    for (let i = 0; i < 120 * 15; i++) {
      focus.updateReal(1 / 120);
      const execution = focus.takeExecution();
      if (execution)
        assert.ok(
          m.commitFocus(
            execution.activationId,
            execution.rallyId,
            execution.stroke,
            p,
          ),
        );
      const dt = m.limitSimulationDt(focus.timeScale / 120),
        point = m.plannedPlayerContact();
      const next = motor.step(
        p,
        point
          ? { x: point.x - 0.06, z: Math.max(1.6, point.z + 0.5) }
          : { x: 0, z: 2.75 },
        dt,
        0,
      );
      p = { ...p, ...next, vx: motor.velocity.x, vz: motor.velocity.z };
      if (armed && !activated) {
        const cue = m.releaseIn(p, control.startupAt(m.inputClock));
        if (!control.charging && cue !== null && cue > 0.4)
          control.begin(m.time, "space");
        if (control.charging && cue !== null && cue <= STEP && cue > -STEP) {
          const shot = control.release(m.time, "space", aim)!;
          const e = m.evaluateRelease(shot, p);
          releaseError = e.error;
          assert.ok(
            focus.activateArmed(
              shot,
              e.error,
              e.context.goodTolerance,
              e.context.canPrepare,
            ),
          );
          assert.ok(m.reserveFocus(focus.command!.activationId, p, shot));
          control.shot = null;
          p.stroke = null;
          activated = true;
        }
      }
      if (focus.aiming) {
        aimed += 1 / 120;
        focus.setTarget({ ...aim, yaw: 0.025 });
        if (!timeout && aimed > 0.3) focus.confirm();
      }
      m.update(dt, p, { x: -0.25, y: 1.18, z: 2.42 });
      for (const event of m.drainEvents())
        if (event.kind === "paddle") {
          if (event.side === 1 && !armed) {
            assert.ok(m.earlyFocusEligibility(p));
            assert.ok(focus.arm());
            armed = true;
            assert.equal(focus.timeScale, 1);
          } else if (event.side === 0 && m.contact?.focusId) {
            hits++;
            focus.contactCompleted();
            assert.ok(Math.abs(m.contact.error - releaseError) < 1e-9);
          } else if (event.side === 1 && hits) cpuAfter++;
        }
      if (hits && cpuAfter) break;
    }
    assert.ok(armed && activated);
    assert.equal(hits, 1);
    assert.ok(cpuAfter > 0);
    assert.deepEqual(m.score, [0, 0]);
  }
});
