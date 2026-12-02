import { test } from "node:test";
import assert from "node:assert/strict";
import { Match, STEP, type PlayerFrame } from "../src/game/match.ts";
import { StrokeControl } from "../src/game/stroke.ts";
import { applySpin, readSpin } from "../src/game/directional-spin.ts";
import { defaultBindings } from "../src/player/bindings.ts";

function replay(scenario: "serve" | "return" | "whiff" | "deuce" | "winner") {
  const m = new Match(44);
  const body: PlayerFrame = { x: 0, z: 2.56, yaw: 0, pitch: -0.42, stroke: null };
  const held = { x: -0.29, y: 1.25, z: 1.89 };
  const shot = new StrokeControl().tap(0, "topspin", body);
  if (scenario === "serve") m.action(held, shot);
  else {
    m.phase = "rally";
    m.lastHitter = 1;
    m.serveStage = 2;
    m.bounces = 1;
    m.position = { x: 0.08, y: 1.36, z: 1.8 };
    m.velocity = { x: 0, y: 0.1, z: 3 };
    if (scenario === "deuce" || scenario === "winner") {
      m.score = scenario === "deuce" ? [10,10] : [10,11];
      m.games = [0,1];
    }
  }
  const log = [];
  const round = (n: number) => Math.round(n * 10000) / 10000;
  for (let tick=1;tick<=480;tick++) {
    if (scenario==="return" && !body.stroke && Math.abs(m.releaseIn(body,shot.startup) ?? 1)<STEP) {
      body.stroke=applySpin({...shot,releasedAt:m.time},readSpin(new Set(["KeyW","KeyA"]),defaultBindings));
    }
    if(scenario==="whiff" && tick===1) body.stroke={...shot,releasedAt:-0.5};
    m.update(STEP,body,held);
    for (const e of m.drainEvents()) {
      if (e.kind==="bounce") continue;
      log.push([tick,e.kind,e.side,...[m.velocity.x,m.velocity.y,m.velocity.z,m.spin,m.sideSpin].map(round),...m.score]);
    }
    if(log.length && (scenario==="return" || scenario==="serve" || scenario==="whiff" || m.phase==="point" || m.phase==="match")) break;
  }
  return log;
}

const baseline = {
  "serve": [
    [
      92,
      "paddle",
      0,
      -0.0629,
      0,
      -3.7386,
      0.71,
      0,
      0,
      0
    ]
  ],
  "return": [
    [
      48,
      "paddle",
      0,
      1.7654,
      3.6126,
      -6.151,
      0.7952,
      0.868,
      0,
      0
    ]
  ],
  "whiff": [
    [
      1,
      "whiff",
      0,
      0,
      0.0591,
      2.9989,
      0,
      0,
      0,
      0
    ]
  ],
  "deuce": [
    [
      89,
      "point",
      1,
      0,
      0,
      0,
      0,
      0,
      10,
      11
    ]
  ],
  "winner": [
    [
      89,
      "point",
      1,
      0,
      0,
      0,
      0,
      0,
      10,
      12
    ],
    [
      89,
      "match",
      1,
      0,
      0,
      0,
      0,
      0,
      10,
      12
    ]
  ]
} as const;
test("seeded single-player replay retains contacts, spin, deuce and match point", () => {
 for(const key of Object.keys(baseline) as (keyof typeof baseline)[]) assert.deepEqual(replay(key),baseline[key],key);
});
