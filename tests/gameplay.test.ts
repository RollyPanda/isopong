import { defaultBindings } from "../src/player/bindings.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Match, STEP } from "../src/game/match.ts";
import type { PlayerFrame } from "../src/game/match.ts";
import { StrokeControl } from "../src/game/stroke.ts";
import type { Stroke } from "../src/game/stroke.ts";
import {
  reachSolution,
  selectStroke,
  sweptPaddleContact,
} from "../src/game/contact.ts";
import { solveArm } from "../src/characters/ik.ts";
import { PlayerController } from "../src/player/controller.ts";
import type { Input } from "../src/player/input.ts";
import type { GameState } from "../src/core/state.ts";
import {
  integrateFlight,
  bounceFlight,
  tableContact,
  predictContact,
} from "../src/game/ball-physics.ts";
const held = { x: -0.25, y: 1.18, z: 2.42 },
  aim = { yaw: 0, pitch: -0.28, x: 0 };
const player = (): PlayerFrame => ({
  x: 0,
  z: 2.9,
  yaw: 0,
  pitch: -0.28,
  stroke: null,
});
function click(
  now: number,
  source: "mouse" | "right" = "mouse",
  hold = 0,
): Stroke {
  const control = new StrokeControl();
  control.begin(now - hold, source);
  return control.release(now, source, aim)!;
}
function incoming(m: Match, z = 1.8) {
  m.phase = "rally";
  m.lastHitter = 1;
  m.serveStage = 2;
  m.bounces = 1;
  m.position = { x: 0.08, y: 1.36, z };
  m.velocity = { x: 0, y: 0.1, z: 4 };
}
function advance(m: Match, p: PlayerFrame, time: number) {
  const events = [];
  for (let i = 0; i < time / STEP; i++) {
    m.update(STEP, p, held);
    events.push(...m.drainEvents());
  }
  return events;
}
test("quick click is a full normal return; charging adds speed potential and recovery", () => {
  const quick = click(1),
    charged = click(1, "mouse", 0.7),
    defensive = click(1, "right");
  assert.equal(quick.kind, "quick");
  assert.equal(quick.power, 0.5);
  assert.ok(charged.power > 0.8);
  assert.ok(charged.recovery! > quick.recovery!);
  assert.equal(defensive.kind, "defensive");
  assert.ok(defensive.power < quick.power);
});
test("slightly early quick click buffers to contact without arming another return", () => {
  const m = new Match(),
    p = player();
  incoming(m);
  p.stroke = click(0);
  const events = advance(m, p, 0.3);
  assert.ok(
    events.some((e) => e.kind === "paddle" && e.side === 0),
    JSON.stringify(events),
  );
  incoming(m);
  const second = advance(m, p, 0.4);
  assert.ok(!second.some((e) => e.kind === "paddle" && e.side === 0));
});
test("defensive contact is more forgiving than a standard late return", () => {
  const normal = new Match(),
    defensive = new Match(),
    p = player(),
    q = player();
  // Match the late contact envelope with the physical drag coefficient.
  incoming(normal, 2.96);
  incoming(defensive, 2.96);
  p.stroke = click(0);
  q.stroke = click(0, "right");
  const a = advance(normal, p, 0.1),
    b = advance(defensive, q, 0.1);
  assert.ok(!a.some((e) => e.kind === "paddle" && e.side === 0));
  assert.ok(
    b.some((e) => e.kind === "paddle" && e.side === 0),
    JSON.stringify(b),
  );
});
test("practice sustains ordinary click rallies without holding or selecting a hand", () => {
  const m = new Match(44),
    p = player(),
    c = new StrokeControl();
  m.practice = true;
  m.server = 1;
  let returns = 0;
  for (let i = 0; i < 240 * 14; i++) {
    const cue = m.releaseIn(p);
    if (
      cue !== null &&
      Math.abs(cue) < STEP &&
      m.time - (p.stroke?.releasedAt ?? -10) > 0.3
    ) {
      c.begin(m.time, "mouse");
      p.stroke = c.release(m.time, "mouse", aim);
    }
    const oldX = m.aiX,
      oldZ = m.aiZ;
    m.update(STEP, p, held);
    assert.ok(
      Math.abs(m.aiX - oldX) <= 1.45 * STEP + 1e-9 &&
        Math.abs(m.aiZ - oldZ) <= 1.45 * STEP + 1e-9,
    );
    for (const event of m.drainEvents())
      if (event.kind === "paddle") {
        if (event.side === 0) {
          returns++;
          assert.equal(event.cleanRun, m.cleanRun);
          assert.equal(event.perfectReturn, m.feedback?.label === "PERFECT");
        } else {
          assert.equal(event.cleanRun, 0);
          assert.equal(event.perfectReturn, false);
        }
        if (event.side === 1)
          assert.ok(
            reachSolution(m.contact!.position, { x: m.aiX, z: m.aiZ }, 1)
              .reachable,
          );
      }
  }
  assert.ok(returns >= 6);
  assert.ok(m.bestRally >= 10);
  assert.ok(m.bestCleanRun >= 2);
  assert.deepEqual(m.score, [0, 0]);
  m.newMatch();
  assert.equal(m.cleanRun, 0);
  assert.equal(m.bestCleanRun, 0);
});
test("Space-style automatic serve completes with no held button or release", () => {
  const m = new Match(),
    p = player();
  m.action(held, click(0));
  const events = advance(m, p, 0.5);
  assert.ok(events.some((e) => e.kind === "paddle" && e.side === 0));
  assert.equal(m.contact?.strokeType, "serve");
});
test("stroke choice covers both hands, loop, block, chop, smash and serve", () => {
  const base: Stroke = { ...click(0), spin: "flat", recipe: undefined };
  assert.equal(selectStroke(base, 0.2, 1.1), "forehand-drive");
  assert.equal(selectStroke(base, -0.3, 1.1), "backhand-drive");
  assert.equal(
    selectStroke({ ...base, spin: "topspin" }, 0.2, 1.1),
    "topspin-loop",
  );
  assert.equal(
    selectStroke({ ...click(0, "right"), recipe: undefined }, 0.2, 1.1),
    "block",
  );
  assert.equal(selectStroke({ ...base, spin: "backspin" }, 0.2, 1.1), "chop");
  assert.equal(selectStroke({ ...base, power: 1 }, 0.2, 1.5), "smash");
  assert.equal(selectStroke(base, 0.2, 1.1, true), "serve");
});
test("analytic IK preserves both bone lengths for close, far, crossed and degenerate targets", () => {
  const shoulder = { x: 0.205, y: 1.25, z: 0 };
  for (const target of [
    { x: 0.3, y: 1, z: -0.5 },
    { x: -0.4, y: 1, z: -0.3 },
    { x: 0, y: 1, z: -2 },
    shoulder,
  ]) {
    const solution = solveArm(shoulder, target, { x: 0.37, y: 1.04, z: -0.17 });
    assert.ok(
      Math.abs(
        Math.hypot(
          solution.elbow.x - shoulder.x,
          solution.elbow.y - shoulder.y,
          solution.elbow.z - shoulder.z,
        ) - 0.325,
      ) < 1e-9,
    );
    assert.ok(
      Math.abs(
        Math.hypot(
          solution.wrist.x - solution.elbow.x,
          solution.wrist.y - solution.elbow.y,
          solution.wrist.z - solution.elbow.z,
        ) - 0.3,
      ) < 1e-9,
    );
  }
});
test("swept moving paddle detects a fast crossing and rejects an obvious miss", () => {
  const bat = { x: 0, y: 1, z: 2 };
  assert.ok(
    sweptPaddleContact({ x: 0, y: 1, z: 1 }, { x: 0, y: 1, z: 3 }, bat, bat)
      .hit,
  );
  assert.ok(
    !sweptPaddleContact({ x: 1, y: 1, z: 1 }, { x: 1, y: 1, z: 3 }, bat, bat)
      .hit,
  );
  assert.ok(
    !reachSolution({ x: 0, y: 1.1, z: 1 }, { x: 0, z: 2.9 }, 0).reachable,
  );
});
test("mouse placement is independent of the camera and assistance stays bounded", () => {
  const state = {
    mode: "preview",
    sensitivity: 0.0017,
    cameraAssist: true,
  } as GameState;
  const input = {
    active: true,
    bindings: defaultBindings,
    keys: new Set(),
    onLook: () => {},
    onAim: () => {},
  } as unknown as Input;
  const camera = new THREE.PerspectiveCamera(),
    controller = new PlayerController(camera, input, state);
  const initial = camera.rotation.clone();
  state.mode = "active";
  input.onLook(100, -60);
  controller.update(0.1);
  assert.notEqual(controller.aimYaw, 0);
  assert.notEqual(controller.aimPitch, -0.42);
  assert.equal(camera.rotation.x, initial.x);
  assert.equal(camera.rotation.y, initial.y);
  for (let i = 0; i < 120; i++)
    controller.trackBall({ x: 20, y: 10, z: -2 }, 1 / 120);
  assert.ok(
    Math.abs(camera.rotation.y) <= 0.075 &&
      Math.abs(camera.rotation.x + 0.35) <= 0.026,
  );
  state.cameraAssist = false;
  for (let i = 0; i < 120; i++)
    controller.trackBall({ x: 20, y: 10, z: -2 }, 1 / 60);
  assert.ok(Math.abs(camera.rotation.y) < 0.001);
});
test("sidespin produces lateral Magnus curvature and changes the sideways table bounce", () => {
  const f = {
      position: { x: 0, y: 1.3, z: 1 },
      velocity: { x: 0, y: 1, z: -5 },
      spin: 0,
      sideSpin: 0.7,
    },
    other = structuredClone(f);
  other.sideSpin = -0.7;
  for (let i = 0; i < 40; i++) {
    integrateFlight(f, STEP);
    integrateFlight(other, STEP);
  }
  assert.ok(f.position.x < 0 && other.position.x > 0);
  const x = f.velocity.x;
  bounceFlight(f);
  assert.notEqual(f.velocity.x, x);
});
test("thin table edges have swept collision normals rather than tunneling", () => {
  const edge = tableContact({ x: 1, y: 0.74, z: 0 }, { x: 0.6, y: 0.74, z: 0 });
  assert.ok(edge?.edge);
  assert.equal(edge?.normal.x, 1);
});
test("contact prediction never offers a stroke before the required receiver bounce", () => {
  const f = {
    position: { x: 0, y: 1.3, z: -1 },
    velocity: { x: 0, y: 1, z: 5 },
    spin: 0,
  };
  assert.equal(predictContact(f, 0.1, 1, 1), null);
});

test("CPU footwork respects the same table exclusion boundary as player movement", () => {
  const m = new Match(),
    p = player();
  m.aiZ = -1.65;
  m.phase = "rally";
  m.lastHitter = 0;
  m.serveStage = 2;
  m.bounces = 1;
  m.position = { x: 0, y: 1.02, z: -0.65 };
  m.velocity = { x: 0, y: 0.3, z: -1.4 };
  for (let i = 0; i < 180; i++) {
    m.update(STEP, p, held);
    if (Math.abs(m.aiX) < 0.7625 + 0.23)
      assert.ok(-m.aiZ >= 1.37 + 0.23 - 1e-9);
  }
});

test("footwork modes separate automatic positioning, immediate assisted override and manual input", () => {
  function setup(mode: GameState["movementMode"]) {
    const state = {
      mode: "active",
      movementMode: mode,
      sensitivity: 0.0017,
    } as GameState;
    const input = {
      active: true,
      bindings: defaultBindings,
      keys: new Set<string>(),
      onLook: () => {},
      onAim: () => {},
    } as unknown as Input;
    return {
      input,
      controller: new PlayerController(
        new THREE.PerspectiveCamera(),
        input,
        state,
      ),
    };
  }
  const automatic = setup("automatic"),
    assisted = setup("assisted"),
    manual = setup("manual");
  const observed = {
    contact: { x: -0.45, y: 1.1, z: 2.4 },
    incoming: true,
    recovering: false,
  };
  for (const setup of [automatic, assisted, manual])
    setup.input.keys.add(defaultBindings.spinRight);
  for (let i = 0; i < 36; i++)
    for (const setup of [automatic, assisted, manual])
      setup.controller.update(1 / 120, 1 / 120, observed);
  assert.ok(
    automatic.controller.position.x < 0,
    "automatic follows the ball despite movement input",
  );
  assert.ok(
    assisted.controller.position.x > 0 && manual.controller.position.x > 0,
    "movement keys immediately take control",
  );
  assisted.input.keys.clear();
  for (let i = 0; i < 180; i++)
    assisted.controller.update(1 / 120, 1 / 120, observed);
  assert.ok(
    assisted.controller.position.x < 0,
    "assistance resumes after the override expires",
  );
  const before = automatic.controller.position.clone(),
    aimBefore = automatic.controller.aimYaw;
  automatic.input.onLook(80, 0);
  automatic.controller.update(0.2, 0, observed);
  assert.deepEqual(
    automatic.controller.position,
    before,
    "no simulation time means no body motion",
  );
  assert.notEqual(
    automatic.controller.aimYaw,
    aimBefore,
    "placement still responds in real time",
  );
});

test("default automatic controller sustains real CPU rallies without movement input", () => {
  const state = {
    mode: "active",
    movementMode: "automatic",
    sensitivity: 0.0017,
  } as GameState;
  const input = {
    active: true,
    bindings: defaultBindings,
    keys: new Set<string>(),
    onLook: () => {},
    onAim: () => {},
  } as unknown as Input;
  const controller = new PlayerController(
      new THREE.PerspectiveCamera(),
      input,
      state,
    ),
    m = new Match(44),
    control = new StrokeControl();
  m.practice = true;
  m.newMatch();
  let p = player(),
    returns = 0;
  for (let i = 0; i < 240 * 16; i++) {
    controller.update(STEP, STEP, {
      contact: m.plannedPlayerContact(),
      incoming: m.phase === "rally" && m.lastHitter === 1,
      recovering: m.contact?.side === 0 && m.time - m.contact.at < 0.18,
    });
    p = {
      ...p,
      x: controller.position.x,
      z: controller.position.z,
    };
    const cue = m.releaseIn(p);
    if (
      cue !== null &&
      Math.abs(cue) < STEP &&
      m.time - (p.stroke?.releasedAt ?? -10) > 0.3
    )
      p.stroke = control.tap(m.time, "topspin", aim);
    m.update(STEP, p, held);
    for (const event of m.drainEvents())
      if (event.kind === "paddle" && event.side === 0) {
        returns++;
        assert.ok(reachSolution(m.contact!.position, p, 0).reachable);
      }
  }
  assert.ok(returns >= 4, `${returns} automatic returns`);
  assert.ok(m.bestRally >= 8, `${m.bestRally} rally`);
});

test("movement never shifts the contact countdown or its committed depth across pace and spin", () => {
  for (const speed of [2.5, 4, 7])
    for (const spin of [-0.6, 0, 0.6]) {
      const stationary = new Match(44),
        moving = new Match(44),
        p = player(),
        q = player();
      for (const m of [stationary, moving]) {
        incoming(m, 1.2);
        m.velocity = { x: 0.1, y: 0.8, z: speed };
        m.spin = spin;
      }
      q.x = 0.8;
      q.z = 4;
      let contactZ: number | undefined;
      for (let i = 0; i < 100; i++) {
        q.x = Math.sin(i / 13) * 1.4;
        q.z = 2 + Math.cos(i / 17) * 1.5;
        assert.equal(
          moving.releaseIn(q),
          stationary.releaseIn(p),
          `pace ${speed}, spin ${spin}, frame ${i}`,
        );
        const contact = moving.plannedPlayerContact();
        if (contact) {
          contactZ ??= contact.z;
          assert.equal(
            contact.z,
            contactZ,
            "footwork target retains the shot's contact depth",
          );
        }
        stationary.update(STEP, p, held);
        moving.update(STEP, q, held);
        if (stationary.phase !== "rally") break;
      }
    }
  function arrival(speed: number) {
    const m = new Match();
    incoming(m, 1.8);
    m.velocity.z = speed;
    return m.releaseIn(player())!;
  }
  assert.ok(
    arrival(7) < arrival(4) && arrival(4) < arrival(2.5),
    "pace changes arrival time",
  );
});

test("automatic footwork holds contact instead of retreating when the incoming forecast disappears", () => {
  const state = {
    mode: "active",
    movementMode: "automatic",
    sensitivity: 0.0017,
  } as GameState;
  const input = {
    active: true,
    bindings: defaultBindings,
    keys: new Set(),
    onLook: () => {},
    onAim: () => {},
  } as unknown as Input;
  const controller = new PlayerController(
    new THREE.PerspectiveCamera(),
    input,
    state,
  );
  const observation = {
    incoming: true,
    recovering: false,
    contact: { x: 0, y: 1.1, z: 1.15 },
  };
  for (let i = 0; i < 240; i++) controller.update(STEP, STEP, observation);
  const depth = controller.position.z;
  for (let i = 0; i < 120; i++)
    controller.update(STEP, STEP, { ...observation, contact: null });
  assert.ok(
    controller.position.z <= depth + 0.03,
    `missing forecast does not send the player away from a short ball: ${depth} -> ${controller.position.z}`,
  );
  for (let i = 0; i < 120; i++)
    controller.update(STEP, STEP, {
      ...observation,
      incoming: false,
      contact: null,
    });
  assert.ok(
    controller.position.z > depth + 0.4,
    "ready-position recovery begins after the incoming flight ends",
  );
});

test("the same timed stroke receives the same timing grade from different reachable positions", () => {
  const matches = [new Match(44), new Match(44)],
    frames = [player(), player()],
    controls = [new StrokeControl(), new StrokeControl()];
  frames[0].x = -0.08;
  frames[0].z = 2.7;
  frames[1].x = 0.12;
  frames[1].z = 3;
  for (const m of matches) incoming(m, 1.8);
  let released = false;
  for (let i = 0; i < 160; i++) {
    const cue = matches[0].releaseIn(frames[0]);
    if (!released && cue !== null && cue < STEP) {
      frames.forEach(
        (p, index) =>
          (p.stroke = controls[index].tap(matches[index].time, "topspin", aim)),
      );
      released = true;
    }
    matches.forEach((m, index) => m.update(STEP, frames[index], held));
    if (matches.every((m) => m.feedback?.contact)) break;
  }
  assert.ok(
    matches.every((m) => m.feedback?.contact),
    "both positions remain physically reachable",
  );
  assert.ok(
    Math.abs(matches[0].feedback!.error - matches[1].feedback!.error) < 1e-9,
  );
  assert.equal(matches[0].feedback!.label, matches[1].feedback!.label);
});

test("very early releases are judged EARLY rather than turning into automatic successful strokes", () => {
  const m = new Match(44),
    control = new StrokeControl(),
    p = player();
  m.practice = true;
  m.newMatch();
  let pressed = false,
    early = false,
    hits = 0;
  for (let i = 0; i < 240 * 5; i++) {
    const cue = m.releaseIn(p);
    if (!pressed && cue !== null && cue > 0.4 && cue < 0.5) {
      p.stroke = control.tap(m.time, "topspin", aim);
      pressed = true;
    }
    m.update(STEP, p, held);
    for (const event of m.drainEvents()) {
      if (event.kind === "whiff" && event.text === "EARLY") early = true;
      if (event.kind === "paddle" && event.side === 0) hits++;
    }
    if (early) break;
  }
  assert.ok(pressed && early);
  assert.equal(hits, 0);
});

test("the displayed contact countdown remains a true deadline as the ball slows", () => {
  const m = new Match(),
    p = player();
  incoming(m, 1.1);
  m.velocity = { x: 0, y: 0.5, z: 5 };
  m.spin = -0.5;
  const start = m.releaseIn(p)!;
  for (let i = 0; i < 60; i++) {
    m.update(STEP, p, held);
    const cue = m.releaseIn(p);
    if (cue !== null)
      assert.ok(
        Math.abs(cue - (start - m.time)) < 1e-9,
        "a pending swing and HUD share one arrival time",
      );
  }
});
