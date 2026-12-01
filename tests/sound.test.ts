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
  for (const kind of [
    "paddle",
    "bounce",
    "net",
    "whiff",
    "point",
    "let",
    "game",
    "match",
    "focus",
  ] as const) {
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
test("paddle and table contacts have different waveforms; victories have a longer tail", () => {
  const paddle = synthesizeSound(event("paddle")),
    table = synthesizeSound(event("bounce")),
    win = synthesizeSound(event("match"));
  assert.notDeepEqual(paddle, table);
  assert.ok(win.length > paddle.length * 4);
  assert.ok(energy(win.subarray(12000)) > 0.1);
});

test("clean returns build a capped musical phrase and perfect timing changes its attack", () => {
  const hit = (run: number, perfect = false, side: 0 | 1 = 0) =>
    synthesizeSound(
      event("paddle", { cleanRun: run, perfectReturn: perfect, side }),
    );
  assert.notDeepEqual(hit(0), hit(1));
  assert.notDeepEqual(hit(1), hit(2));
  assert.notDeepEqual(hit(1), hit(1, true));
  assert.deepEqual(hit(4), hit(12));
  assert.deepEqual(hit(0, false, 1), hit(3, false, 1));
});
