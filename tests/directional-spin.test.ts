import test from "node:test";
import assert from "node:assert/strict";
import { defaultBindings } from "../src/player/bindings.ts";
import { readSpin, applySpin } from "../src/game/directional-spin.ts";
import { StrokeControl } from "../src/game/stroke.ts";
import {
  evaluateContact,
  resolveContactStroke,
} from "../src/game/contact-evaluation.ts";
import {
  aerodynamicForces,
  serveFlight,
  strokeFlight,
} from "../src/game/ball-physics.ts";

const aim = { yaw: 0, pitch: -0.42, x: 0 },
  origin = { x: 0, y: 1.15, z: 1.7 };
const assessment = evaluateContact({
  side: 0,
  point: origin,
  incoming: { x: 0, y: 0.2, z: 4 },
  spin: 0.6,
  sideSpin: 0,
  body: { x: 0, z: 2.1 },
  after: 0.12,
  preparation: 0.8,
  charge: 0.7,
  selected: "chop",
});
test("spin keys combine, cancel independently and govern the flight of returns and serves", () => {
  for (const [codes, label, v, h] of [
    ["W", "Topspin", 1, 0],
    ["S", "Backspin", -1, 0],
    ["A", "Leftspin", 0, -1],
    ["D", "Rightspin", 0, 1],
    ["WA", "Top-left spin", 1, -1],
    ["WD", "Top-right spin", 1, 1],
    ["SA", "Back-left spin", -1, -1],
    ["SD", "Back-right spin", -1, 1],
    ["WS", "Flat", 0, 0],
    ["AD", "Flat", 0, 0],
    ["WAD", "Topspin", 1, 0],
    ["WSAD", "Flat", 0, 0],
  ] as const) {
    const held = new Set(Array.from(codes, (key) => "Key" + key));
    const input = readSpin(held, defaultBindings);
    assert.equal(input.label, label);
    const shot = applySpin(new StrokeControl().tap(1, "chop", aim), input);
    held.clear();
    const evaluated = resolveContactStroke(shot, assessment, 0);
    for (const flight of [
      strokeFlight(origin, evaluated, 0),
      serveFlight(origin, shot, 0),
    ]) {
      assert.equal(Math.sign(flight.spin) || 0, v, codes);
      assert.equal(Math.sign(-(flight.sideSpin ?? 0)) || 0, h, codes);
      const atLevel = { ...flight, velocity: { x: 0, y: 0, z: -4 } };
      assert.equal(
        Math.sign(aerodynamicForces(atLevel).magnus.x) || 0,
        h,
        codes,
      );
    }
  }
});
test("rebound spin reads the new keys and an unmodified stroke retains its recipe spin", () => {
  const bindings = { ...defaultBindings, spinTop: "KeyT" };
  const old = readSpin(new Set(["KeyW"]), bindings);
  assert.equal(old.pressed.length, 0);
  const baseline = new StrokeControl().tap(1, "chop", aim);
  assert.equal(applySpin(baseline, old).spin, "backspin");
  assert.equal(
    readSpin(new Set(["KeyT", "KeyA"]), bindings).label,
    "Top-left spin",
  );
  assert.ok(!Object.values(defaultBindings).includes("KeyT"));
});
