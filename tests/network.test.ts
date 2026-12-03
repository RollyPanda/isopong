import { test } from "node:test";
import assert from "node:assert/strict";
import { ConnectionHealth, bodyPosition } from "../src/online/network.ts";

test("connection health detects stalled and dead links and recovers on real packets", () => {
  const health = new ConnectionHealth();
  health.receive(1000);
  assert.equal(health.state(1001), "connecting");
  health.sample(40);
  assert.equal(health.state(1100), "connected");
  assert.equal(health.state(2999), "connected"); // ordinary two-second sync cadence
  assert.equal(health.state(4000), "stalled");
  assert.equal(health.state(9000), "disconnected");
  health.receive(9100);
  assert.equal(health.state(9100), "connected");
});
test("latency and jitter are measured rather than fabricated; invalid samples are ignored", () => {
  const health = new ConnectionHealth();
  health.receive(0);
  health.sample(NaN);
  health.sample(-10);
  assert.equal(health.rtt, null);
  health.sample(40);
  health.sample(500);
  assert.equal(health.state(0), "unstable");
  for (let i = 0; i < 30; i++) health.sample(40);
  assert.equal(health.state(0), "connected");
});
test("body rendering uses observed velocity with bounded lead, including long packet gaps", () => {
  const body = { x: 1, z: 2, vx: 3, vz: -2 };
  assert.deepEqual(bodyPosition(body, -1), { x: 1, z: 2 });
  assert.deepEqual(bodyPosition(body, 10), { x: 1.24, z: 1.84 });
  assert.deepEqual(body, { x: 1, z: 2, vx: 3, vz: -2 });
});
