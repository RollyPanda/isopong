import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readProgress,
  recordBest,
  recordResult,
  dayKey,
  type Result,
} from "../src/player/progress.ts";
const result: Result = {
  id: "first",
  at: 1000,
  mode: "solo",
  opponent: "beginner",
  won: true,
  games: [2, 0],
  bestRally: 8,
  returns: 12,
  perfect: 3,
};
test("progress tolerates disabled/malformed storage and sanitizes saved data", () => {
  for (const raw of [null, "{", "null", "42", "[]"])
    assert.deepEqual(readProgress(raw, "today").history, []);
  const p = readProgress(
    JSON.stringify({
      bestRally: -1,
      tutorial: "yes",
      daily: { day: "today", best: Infinity },
      history: [
        null,
        { ...result, opponent: "<script>" },
        { ...result, id: "bad", games: null },
      ],
    }),
    "today",
  );
  assert.equal(p.bestRally, 0);
  assert.equal(p.tutorial, false);
  assert.equal(p.daily.best, 0);
  assert.equal(p.history.length, 1);
  assert.equal(p.history[0].opponent, "beginner");
});
test("personal best persists while daily progress rolls over in local calendar time", () => {
  const p = recordBest(readProgress(null, "day1"), 12, "day1");
  const next = readProgress(JSON.stringify(p), "day2");
  assert.equal(next.bestRally, 12);
  assert.equal(next.daily.best, 0);
  assert.equal(recordBest(next, 4, "day2").daily.best, 4);
  assert.equal(dayKey(new Date(2026, 11, 3, 23, 59)), "2026-12-03");
});
test("results are deduplicated across repeated finished snapshots and capped", () => {
  let p = readProgress(null);
  p = recordResult(p, result);
  assert.equal(recordResult(p, result), p);
  assert.equal(p.bestRally, 8);
  for (let i = 0; i < 25; i++)
    p = recordResult(p, { ...result, id: String(i) });
  assert.equal(p.history.length, 20);
  assert.equal(p.history[0].id, "24");
});
test("persisted history drops unknown/private fields and bounds invalid counters", () => {
  const p = readProgress(
    JSON.stringify({
      history: [
        {
          ...result,
          mode: "friend",
          opponent: "private name",
          token: "secret",
          code: "ABC234",
          returns: 2,
          perfect: 99,
          bestRally: -5,
        },
      ],
    }),
  );
  assert.equal(p.history[0].opponent, "Friend");
  assert.equal(p.history[0].perfect, 2);
  assert.equal(p.history[0].bestRally, 0);
  assert.ok(!JSON.stringify(p).includes("secret"));
  assert.ok(!JSON.stringify(p).includes("ABC234"));
});

test("session totals count physical returns once per event, excluding serves and opponent hits", async () => {
  const { contactTotals } = await import("../src/player/progress.ts");
  assert.deepEqual(
    contactTotals([
      { kind: "paddle", side: 0, strokeType: "serve" },
      { kind: "paddle", side: 1, perfectReturn: true },
      { kind: "whiff", side: 0 },
      { kind: "paddle", side: 0, perfectReturn: true },
      { kind: "paddle", side: 0, perfectReturn: false },
    ]),
    { returns: 2, perfect: 1 },
  );
});

test("online results stay anonymous and sharing never includes an invitation", async () => {
  const { resultText } = await import("../src/player/progress.ts");
  const p = readProgress(
    JSON.stringify({
      history: [
        { ...result, mode: "online", opponent: "hidden name", token: "secret" },
      ],
    }),
  );
  assert.equal(p.history[0].opponent, "Online opponent");
  const text = resultText(p.history[0], "https://example.com");
  assert.ok(text.includes("online opponent"));
  assert.ok(!text.includes("secret"));
  assert.ok(!text.includes("/party/"));
  assert.ok(!text.includes("CPU"));
});
