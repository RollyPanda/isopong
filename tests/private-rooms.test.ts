import { test } from "node:test";
import assert from "node:assert/strict";
import type { WebSocket } from "ws";
import { Rooms } from "../server/rooms.ts";
import { VERSION } from "../src/online/protocol.ts";

function table() {
  let now = 1000;
  const service = new Rooms(() => now);
  function socket() {
    const messages: any[] = [];
    const closes: { code: number; reason: string }[] = [];
    const ws = {
      readyState: 1,
      send: (data: string) => messages.push(JSON.parse(data)),
      close(code: number, reason: string) {
        closes.push({ code, reason });
        Object.assign(ws, { readyState: 2 });
      },
    } as unknown as WebSocket;
    return {
      messages,
      closes,
      backlog: (bytes: number) => Object.assign(ws, { bufferedAmount: bytes }),
      send: (type: string, fields = {}) =>
        service.message(ws, { type, v: VERSION, ...fields }),
      disconnect: () => service.disconnect(ws),
      last: (type: string) => messages.findLast((m) => m.type === type),
    };
  }
  const a = socket(),
    b = socket();
  a.send("create");
  const { code, token } = a.last("seat");
  b.send("join", { code });
  function tick(ms: number) {
    for (let i = 0; i < ms; i += 8) {
      now += 8;
      service.tick();
    }
  }
  return { a, b, code, token, socket, tick };
}
test("private invitations have two seats, require both ready and cancel immediately", () => {
  const { a, b, code, socket } = table();
  const third = socket();
  third.send("join", { code });
  assert.match(third.last("error").reason, /two players/);
  b.send("ready");
  assert.equal(b.last("room").status, "waiting");
  a.send("cancel");
  assert.ok(b.last("closed"));
  third.send("join", { code });
  assert.match(third.last("error").reason, /expired/);
});
test("a reconnected seat replays its unfinished rally exactly once; a second disconnect forfeits", () => {
  const { a, b, code, token, socket, tick } = table();
  a.send("ready");
  b.send("ready");
  tick(40);
  const frame = a.last("frame");
  a.send("input", {
    match: frame.match,
    rally: frame.rally,
    seq: 80,
    at: frame.at,
    action: "press",
    recipe: "topspin",
    dx: 0,
    dz: 0,
    yaw: 0,
    pitch: -0.42,
  });
  tick(300);
  assert.equal(b.last("frame").phase, "toss");
  a.disconnect();
  assert.equal(b.last("room").status, "paused");
  const guest = socket();
  guest.send("resume", { code, token: "bad" });
  assert.ok(guest.last("error"));
  const fresh = socket();
  fresh.send("resume", { code, token });
  tick(40);
  const resumed = fresh.last("frame");
  assert.equal(resumed.phase, "ready");
  assert.deepEqual(resumed.score, [0, 0]);
  assert.ok(resumed.rally > frame.rally);
  fresh.send("input", {
    match: frame.match,
    rally: frame.rally,
    seq: 1,
    at: resumed.at,
    action: "press",
    recipe: "topspin",
    dx: 0,
    dz: 0,
    yaw: 0,
    pitch: -0.42,
  });
  tick(200);
  assert.equal(b.last("frame").phase, "ready");
  fresh.send("input", {
    match: resumed.match,
    rally: resumed.rally,
    seq: 2,
    at: resumed.at + 200,
    action: "press",
    recipe: "topspin",
    dx: 0,
    dz: 0,
    yaw: 0,
    pitch: -0.42,
  });
  tick(200);
  assert.equal(b.last("frame").phase, "toss");
  fresh.disconnect();
  assert.equal(b.last("room").winner, 1);
});
test("grace expiry, rematch and simultaneous loss produce one unambiguous result", () => {
  const { a, b, socket, code, token, tick } = table();
  a.send("ready");
  b.send("ready");
  const id = b.last("room").match;
  a.disconnect();
  tick(30010);
  assert.equal(b.last("room").winner, 1);
  const fresh = socket();
  fresh.send("resume", { code, token });
  fresh.send("ready");
  b.send("ready");
  tick(40);
  assert.notEqual(b.last("room").match, id);
  assert.deepEqual(b.last("frame").games, [0, 0]);
  fresh.disconnect();
  b.disconnect();
  const spectator = socket();
  spectator.send("resume", { code, token });
  assert.equal(spectator.last("room").winner, null);
});

test("disconnect at deuce retains the completed score and correct server", () => {
  const { a, b, code, token, socket, tick } = table();
  a.send("ready");
  b.send("ready");
  tick(40);
  let seq = 0;
  function serve() {
    const f = a.last("frame"),
      s = f.server === 0 ? a : b;
    s.send("input", {
      match: f.match,
      rally: f.rally,
      seq: ++seq,
      at: f.at,
      action: "press",
      recipe: "topspin",
      dx: 0,
      dz: 0,
      yaw: 0,
      pitch: -0.42,
    });
  }
  for (let point = 0; point < 20; point++) {
    serve();
    tick(4000);
    assert.equal(a.last("frame").phase, "ready");
  }
  const deuce = a.last("frame");
  assert.deepEqual(deuce.score, [10, 10]);
  serve();
  tick(180);
  a.disconnect();
  tick(1000);
  const back = socket();
  back.send("resume", { code, token });
  const replay = back.last("frame");
  assert.equal(replay.phase, "ready");
  assert.deepEqual(replay.score, deuce.score);
  assert.equal(replay.server, deuce.server);
});

test("slow recipients cannot accumulate an unbounded snapshot queue", () => {
  const { a, b, tick } = table();
  a.send("ready");
  b.send("ready");
  tick(40);
  a.backlog(300000);
  const count = a.messages.length;
  tick(100);
  assert.deepEqual(a.closes, [{ code: 1013, reason: "Connection too slow" }]);
  assert.equal(a.messages.length, count);
  assert.equal(b.last("frame").phase, "ready");
});

test("a valid token reclaims a half-open seat and isolates the replaced socket", () => {
  const { a, b, code, token, socket, tick } = table();
  a.send("ready");
  b.send("ready");
  tick(40);
  const replacement = socket();
  replacement.send("resume", { code, token });
  assert.match(a.last("closed").reason, /another tab/);
  assert.equal(replacement.last("seat").side, 0);
  assert.equal(b.last("room").status, "playing");
  a.disconnect();
  assert.equal(b.last("room").status, "playing");
  replacement.disconnect();
  assert.equal(b.last("room").winner, 1);
});

test("public queue pairs two humans, requires both ready, and keeps private invitations separate", () => {
  const { socket, code } = table();
  const a = socket(),
    b = socket(),
    c = socket();
  a.send("matchmake");
  const queued = a.last("seat");
  assert.notEqual(queued.code, code);
  assert.equal(a.last("room").public, true);
  assert.deepEqual(a.last("room").connected, [true, false]);
  b.send("matchmake");
  assert.equal(b.last("seat").code, queued.code);
  assert.equal(b.last("seat").side, 1);
  a.send("ready");
  assert.equal(a.last("room").status, "waiting");
  b.send("ready");
  assert.equal(a.last("room").status, "playing");
  c.send("matchmake");
  assert.notEqual(c.last("seat").code, queued.code);
});
test("queue cancellation, expiry and pre-match disconnect cannot leave ghost opponents", () => {
  const { socket, tick } = table();
  const a = socket(),
    b = socket();
  a.send("matchmake");
  const code = a.last("seat").code;
  a.send("cancel");
  assert.ok(a.last("closed"));
  b.send("matchmake");
  assert.notEqual(b.last("seat").code, code);
  b.disconnect();
  const c = socket();
  c.send("matchmake");
  assert.deepEqual(c.last("room").connected, [true, false]);
  tick(120010);
  assert.match(c.last("closed").reason, /Search ended/);
  const d = socket();
  d.send("matchmake");
  assert.notEqual(d.last("seat").code, c.last("seat").code);
});
test("public seats retain authenticated reconnect and cannot be stolen via an invite", () => {
  const { socket } = table();
  const a = socket(),
    b = socket(),
    intruder = socket(),
    replacement = socket();
  a.send("matchmake");
  b.send("matchmake");
  const seat = a.last("seat");
  intruder.send("join", { code: seat.code });
  assert.match(intruder.last("error").reason, /Find an opponent/);
  replacement.send("resume", { code: seat.code, token: seat.token });
  assert.equal(replacement.last("seat").side, 0);
  assert.ok(!b.last("closed"));
  replacement.send("ready");
  b.send("ready");
  assert.equal(b.last("room").status, "playing");
});

test("leaving before a public match clears readiness before a replacement joins", () => {
  const { socket } = table();
  const a = socket(),
    b = socket(),
    c = socket();
  a.send("matchmake");
  b.send("matchmake");
  a.send("ready");
  b.send("leave");
  assert.deepEqual(a.last("room").ready, [false, false]);
  c.send("matchmake");
  c.send("ready");
  assert.equal(c.last("room").status, "waiting");
  a.send("ready");
  assert.equal(c.last("room").status, "playing");
});
