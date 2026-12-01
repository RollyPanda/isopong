import test from "node:test";
import assert from "node:assert/strict";
import { devSettings, devDefaults } from "../src/game/dev-settings.ts";
import {
  evaluateContact,
  evaluatedTiming,
} from "../src/game/contact-evaluation.ts";
import { aerodynamicForces } from "../src/game/ball-physics.ts";
const contact = () =>
  evaluateContact({
    side: 0,
    point: { x: 0, y: 1.15, z: 1.7 },
    incoming: { x: 0, y: 0, z: 4 },
    spin: 0,
    sideSpin: 0,
    body: { x: 0, z: 2.1 },
    after: 0.2,
    preparation: 0.8,
    charge: 0.6,
    selected: "topspin",
  });
test("developer timing changes evaluation and all displayed tolerances consistently", () => {
  try {
    const base = contact();
    Object.assign(devSettings, { enabled: true, timingScale: 2 });
    const wide = contact();
    assert.equal(wide.goodTolerance, base.goodTolerance * 2);
    assert.equal(wide.perfectTolerance, base.perfectTolerance * 2);
    assert.equal(wide.missTolerance, base.missTolerance * 2);
    const error = base.missTolerance * 1.5;
    assert.equal(evaluatedTiming(error, base).valid, false);
    assert.equal(evaluatedTiming(error, wide).valid, true);
    devSettings.enabled = false;
    assert.deepEqual(contact(), base);
  } finally {
    Object.assign(devSettings, devDefaults);
  }
});
test("developer spin and drag toggles affect the live force model", () => {
  try {
    const flight = {
      position: { x: 0, y: 1, z: 1 },
      velocity: { x: 1, y: 1, z: -5 },
      spin: 1,
      sideSpin: 1,
    };
    assert.ok(Math.abs(aerodynamicForces(flight).magnus.x) > 0);
    Object.assign(devSettings, { enabled: true, spinScale: 0, dragScale: 0 });
    const forces = aerodynamicForces(flight);
    assert.equal(forces.magnus.x, 0);
    assert.equal(forces.drag.z, 0);
  } finally {
    Object.assign(devSettings, devDefaults);
  }
});
