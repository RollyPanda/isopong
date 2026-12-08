import { test } from "node:test";
import assert from "node:assert/strict";
import {
  G,
  SURFACE,
  acceleration,
  aerodynamicForces,
  integrateFlight,
  bounceFlight,
  netContact,
  collideNet,
  tableContact,
} from "../src/game/ball-physics.ts";
import type { Flight } from "../src/game/ball-physics.ts";
import { TABLE } from "../src/core/config.ts";
import { Match, STEP } from "../src/game/match.ts";
const flight = (): Flight => ({
  position: { x: 0, y: 1.2, z: 1 },
  velocity: { x: 2, y: 3, z: -6 },
  spin: 0,
});
const dot = (a: { x: number; y: number; z: number }, b: typeof a) =>
  a.x * b.x + a.y * b.y + a.z * b.z;
test("gravity accelerates a stationary ball downward at 9.81 m/s²", () => {
  const f = flight();
  f.velocity = { x: 0, y: 0, z: 0 };
  assert.deepEqual(acceleration(f), { x: 0, y: -G, z: 0 });
  integrateFlight(f, 0.1);
  assert.ok(Math.abs(f.position.y - (1.2 - 0.5 * G * 0.01)) < 1e-12);
  assert.ok(Math.abs(f.velocity.y + G * 0.1) < 1e-12);
});
test("quadratic aerodynamic drag opposes all velocity components and removes kinetic energy", () => {
  const f = flight(),
    drag = aerodynamicForces(f).drag;
  assert.ok(dot(drag, f.velocity) < 0);
  assert.ok(drag.x < 0 && drag.y < 0 && drag.z > 0);
  const faster = structuredClone(f);
  for (const axis of ["x", "y", "z"] as const) faster.velocity[axis] *= 2;
  const doubled = aerodynamicForces(faster).drag;
  assert.ok(Math.abs(doubled.x / drag.x - 4) < 1e-12);
  f.velocity.y = -3;
  assert.ok(aerodynamicForces(f).drag.y > 0);
});
test("Magnus force is perpendicular to travel; spin sign reverses lift and spin decays", () => {
  const top = flight();
  top.spin = 1;
  const force = aerodynamicForces(top).magnus;
  assert.ok(Math.abs(dot(force, top.velocity)) < 1e-10);
  assert.ok(force.y < 0);
  const back = structuredClone(top);
  back.spin = -1;
  assert.ok(aerodynamicForces(back).magnus.y > 0);
  const flat = flight();
  assert.deepEqual(aerodynamicForces(flat).magnus, { x: 0, y: 0, z: 0 });
  integrateFlight(top, STEP);
  assert.ok(top.spin > 0 && top.spin < 1);
});
test("table collision sweeps fast balls, rejects edge misses, dissipates bounce energy and transfers spin", () => {
  assert.ok(tableContact({ x: 0, y: 2, z: 1 }, { x: 0, y: 0.3, z: 1 }));
  assert.equal(
    tableContact(
      { x: TABLE.width, y: 2, z: 1 },
      { x: TABLE.width, y: 0.3, z: 1 },
    ),
    null,
  );
  assert.equal(
    tableContact({ x: 0, y: 0.5, z: 0 }, { x: 0, y: 1, z: 0 }),
    null,
  );
  const f = flight();
  f.position.y = SURFACE;
  f.velocity = { x: 0, y: -4, z: -3 };
  f.spin = 0;
  bounceFlight(f);
  assert.ok(f.velocity.y > 0 && f.velocity.y < 4);
  assert.ok(dot(f.velocity, f.velocity) < 25);
  f.spin = 0.8;
  f.velocity = { x: 0, y: -4, z: -3 };
  bounceFlight(f);
  assert.ok(f.spin < 0.8 && Math.abs(f.velocity.z) > 3);
});
test("net cloth rebounds and slows the ball; tape clips can continue over the net", () => {
  const cloth = netContact(
    { x: 0, y: 0.84, z: 0.6 },
    { x: 0, y: 0.84, z: -0.6 },
  );
  assert.ok(cloth && !cloth.tape);
  const f = flight();
  f.velocity.z = -10;
  f.spin = 0.6;
  collideNet(f, cloth!);
  assert.ok(
    f.velocity.z > 0 && f.velocity.z < 10 && f.position.z > 0 && f.spin < 0.6,
  );
  const tape = netContact(
    { x: 0, y: TABLE.height + TABLE.netHeight + 0.01, z: 0.1 },
    { x: 0, y: TABLE.height + TABLE.netHeight + 0.01, z: -0.1 },
  );
  assert.ok(tape?.tape);
  f.velocity.z = -5;
  collideNet(f, tape!);
  assert.ok(f.velocity.z < 0 && f.velocity.y > 0);
  assert.equal(
    netContact({ x: 2, y: 0.84, z: 0.1 }, { x: 2, y: 0.84, z: -0.1 }),
    null,
  );
  assert.equal(
    netContact({ x: 0, y: 1.4, z: 0.1 }, { x: 0, y: 1.4, z: -0.1 }),
    null,
  );
});
test("a live net fault scores once while the visible rebound continues physically", () => {
  const m = new Match();
  m.phase = "rally";
  m.lastHitter = 0;
  m.serveStage = 2;
  m.position = { x: 0, y: 0.84, z: 0.03 };
  m.velocity = { x: 0, y: 0, z: -20 };
  const p = { x: 0, z: 2.9, yaw: 0, pitch: -0.42, stroke: null },
    held = { x: 0, y: 1.25, z: 1.89 };
  m.update(STEP, p, held);
  assert.equal(m.phase, "point");
  assert.deepEqual(m.score, [0, 1]);
  assert.ok(m.netRebound && m.velocity.z > 0);
  const z = m.position.z;
  m.update(0.1, p, held);
  assert.ok(m.position.z > z);
  assert.deepEqual(m.score, [0, 1]);
});

test("spin/table friction conserves the combined translational and rotational energy budget", async () => {
  const { BALL_MATERIAL: m } = await import("../src/game/ball-physics.ts");
  const energy = (f: Flight) =>
    dot(f.velocity, f.velocity) +
    m.inertiaRatio *
      ((f.spin * m.spinSurfaceSpeed) ** 2 +
        ((f.sideSpin ?? 0) * m.spinSurfaceSpeed) ** 2);
  for (const speed of [0.2, 3, 8, 20])
    for (const vertical of [0.4, 2, 8])
      for (const spin of [-2, -0.8, 0, 0.8, 2]) {
        const f: Flight = {
          position: { x: 0, y: SURFACE, z: 0 },
          velocity: { x: speed * 0.6, y: -vertical, z: -speed * 0.8 },
          spin,
          sideSpin: 0.7,
        };
        const before = energy(f);
        bounceFlight(f);
        assert.ok(
          energy(f) <= before + 1e-9,
          JSON.stringify({ speed, vertical, spin, before, after: energy(f) }),
        );
        assert.ok(f.velocity.y > 0);
      }
});
test("topspin bites, backspin checks, vertical sidespin curves without a fake sideways bounce", () => {
  const hit = (spin: number, sideSpin = 0): Flight => {
    const f: Flight = {
      position: { x: 0, y: SURFACE, z: 0 },
      velocity: { x: 0, y: -5, z: -4 },
      spin,
      sideSpin,
    };
    bounceFlight(f);
    return f;
  };
  assert.ok(Math.abs(hit(1).velocity.z) > 4);
  assert.ok(Math.abs(hit(-1).velocity.z) < Math.abs(hit(0).velocity.z));
  assert.equal(hit(0, 1).velocity.x, 0);
  assert.ok(aerodynamicForces(hit(0, 1)).magnus.x !== 0);
  const f = hit(0.8);
  const previous = structuredClone(f);
  bounceFlight(f);
  assert.deepEqual(f, previous);
});

test("rendered spin axis follows diagonal flight and uses the same physical spin scale", async () => {
  const { angularVelocity, BALL_MATERIAL } =
    await import("../src/game/ball-physics.ts");
  const f = flight();
  f.spin = 0.8;
  f.sideSpin = 0.3;
  const w = angularVelocity(f),
    horizontal = Math.hypot(f.velocity.x, f.velocity.z);
  assert.ok(Math.abs(w.x * f.velocity.x + w.z * f.velocity.z) < 1e-9);
  assert.equal(w.y, (0.3 * BALL_MATERIAL.spinSurfaceSpeed) / 0.02);
  assert.ok(
    Math.abs(
      Math.hypot(w.x, w.z) - (0.8 * BALL_MATERIAL.spinSurfaceSpeed) / 0.02,
    ) < 1e-9,
  );
  assert.ok(horizontal > 0 && w.x < 0 && w.z < 0);
});

test("a 30 cm vertical drop rebounds close to the regulation table's 23 cm reference", () => {
  const f: Flight = {
    position: { x: 0, y: SURFACE + 0.3, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    spin: 0,
  };
  while (f.position.y > SURFACE) integrateFlight(f, STEP);
  f.position.y = SURFACE;
  bounceFlight(f);
  let apex = SURFACE;
  while (f.velocity.y > 0) {
    integrateFlight(f, STEP);
    apex = Math.max(apex, f.position.y);
  }
  assert.ok(
    apex - SURFACE > 0.21 && apex - SURFACE < 0.24,
    String(apex - SURFACE),
  );
});
