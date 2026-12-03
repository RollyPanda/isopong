import { test } from "node:test";
import assert from "node:assert/strict";
import { synthesizeSound } from "../src/game/sound-design.ts";
import type { MatchEvent } from "../src/game/match.ts";
const event = (
  kind: MatchEvent["kind"],
  extra: Partial<MatchEvent> = {},
): MatchEvent => ({
  kind,
  side: 0,
  position: { x: 0, y: 1, z: 1 },
  power: 0.5,
  quality: 1,
  ...extra,
});
const energy = (data: Float32Array) => data.reduce((n, v) => n + v * v, 0);
test("every game sound renders finite audible PCM without clipping", () => {
  for (const kind of ["paddle", "bounce", "net", "whiff"] as const) {
    const s = synthesizeSound(event(kind), 24000);
    assert.ok(s.length > 1000);
    assert.ok(energy(s) > 0.001, kind);
    assert.ok(s.every(Number.isFinite));
    assert.ok(
      s.every((v) => Math.abs(v) < 0.95),
      kind,
    );
    assert.ok(Math.abs(s[s.length - 1]) < 0.002);
  }
});
test("power changes impact energy, and backspin changes the contact texture", () => {
  const soft = synthesizeSound(event("paddle", { power: 0.1, spin: "flat" })),
    hard = synthesizeSound(event("paddle", { power: 1, spin: "flat" })),
    cut = synthesizeSound(event("paddle", { power: 0.5, spin: "backspin" })),
    drive = synthesizeSound(event("paddle", { power: 0.5, spin: "topspin" }));
  assert.ok(energy(hard) > energy(soft) * 1.4);
  assert.notDeepEqual(cut, drive);
});
test("paddle, table, and net have distinct acoustic signatures", () => {
  const paddle = synthesizeSound(event("paddle"));
  const table = synthesizeSound(event("bounce"));
  const net = synthesizeSound(event("net"));
  assert.notDeepEqual(paddle, table);
  assert.ok(energy(net) < energy(table));
});
test("contact energy follows pace and acoustic tails settle quickly", () => {
  const slow = synthesizeSound(event("bounce", { speed: 2 }));
  const fast = synthesizeSound(event("bounce", { speed: 12 }));
  assert.ok(energy(fast) > energy(slow) * 1.8);
  for (const kind of ["paddle", "bounce"] as const) {
    const data = synthesizeSound(event(kind), 48000);
    assert.ok(energy(data.subarray(2400)) < energy(data) * 0.005);
  }
});
test("score, Focus, and timing quality never add musical or artificial contact sounds", () => {
  for (const kind of ["point", "game", "match", "let", "focus"] as const)
    assert.equal(energy(synthesizeSound(event(kind))), 0);
  const hit = (run: number, perfect = false) =>
    synthesizeSound(event("paddle", { cleanRun: run, perfectReturn: perfect }));
  assert.deepEqual(hit(0), hit(1));
  assert.deepEqual(hit(1), hit(12, true));
  assert.deepEqual(
    synthesizeSound(event("paddle", { quality: 0.2 })),
    synthesizeSound(event("paddle", { quality: 1 })),
  );
});
