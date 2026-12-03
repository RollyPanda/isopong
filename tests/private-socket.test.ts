import { test } from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { once } from "node:events";
import { createPartyServer } from "../server/service.ts";
import { VERSION } from "../src/online/protocol.ts";

// Real sockets exercise the same HTTP upgrade, message dispatch, room routing,
// simulation and disconnect hooks as the bundled Vercel worker.
test(
  "two socket clients join, serve, agree on score, reconnect and reject a third seat",
  { timeout: 15000 },
  async () => {
    const service = createPartyServer();
    service.server.listen(0, "127.0.0.1");
    await once(service.server, "listening");
    const address = service.server.address() as { port: number };
    const base =
      process.env.ISOPONG_TEST_SOCKET || `ws://127.0.0.1:${address.port}/play`;
    const clients: WebSocket[] = [];
    async function client() {
      const ws = new WebSocket(base);
      clients.push(ws);
      const queue: any[] = [];
      ws.on("message", (data) => queue.push(JSON.parse(String(data))));
      await once(ws, "open");
      return {
        ws,
        send: (type: string, fields = {}) =>
          ws.send(JSON.stringify({ v: VERSION, type, ...fields })),
        async wait(
          type: string,
          predicate: (message: any) => boolean = () => true,
        ) {
          const end = Date.now() + 6000;
          while (Date.now() < end) {
            const i = queue.findIndex((x) => x.type === type && predicate(x));
            if (i >= 0) return queue.splice(i, 1)[0];
            await new Promise((resolve) => setTimeout(resolve, 10));
          }
          assert.fail(`Timed out waiting for ${type}`);
        },
      };
    }
    try {
      const host = await client();
      host.send("create");
      const seat = await host.wait("seat");
      const guest = await client();
      guest.send("join", { code: seat.code });
      const guestSeat = await guest.wait("seat");
      assert.equal(guestSeat.side, 1);
      const third = await client();
      third.send("join", { code: seat.code });
      assert.match((await third.wait("error")).reason, /two players/);
      host.send("ready");
      guest.send("ready");
      const room = await host.wait("room", (x) => x.status === "playing");
      await guest.wait("room", (x) => x.status === "playing");
      const initial = await host.wait("frame", (x) => x.phase === "ready");
      host.send("input", {
        match: initial.match,
        rally: initial.rally,
        seq: 1,
        at: initial.at,
        action: "press",
        recipe: "topspin",
        dx: 0,
        dz: 0,
        yaw: 0,
        pitch: -0.42,
      });
      await guest.wait(
        "frame",
        (x) => x.phase === "toss" || x.phase === "rally",
      );
      const incoming = await guest.wait(
        "frame",
        (x) =>
          x.phase === "rally" && x.lastHitter === 0 && x.contactAt !== null,
      );
      const command = {
        match: incoming.match,
        rally: incoming.rally,
        seq: 1,
        at: incoming.at,
        action: "press",
        recipe: "topspin",
        dx: 0,
        dz: 0,
        yaw: 0,
        pitch: -0.42,
      };
      guest.send("input", command);
      // Release using the shared cue, including input lead and stroke startup.
      const delay = Math.max(
        0,
        incoming.contactAt - incoming.time - 0.105 - 0.0344,
      );
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      guest.send("input", {
        ...command,
        seq: 2,
        action: "release",
        at: incoming.at + delay * 1000,
      });
      const returned = await host.wait("frame", (x) =>
        x.events.some((e: any) => e.kind === "paddle" && e.side === 1),
      );
      assert.equal(returned.lastHitter, 1);
      const point = await host.wait("frame", (x) => x.phase === "point");
      const same = await guest.wait("frame", (x) => x.phase === "point");
      assert.deepEqual(point.score, same.score);
      assert.equal(point.score[0] + point.score[1], 1);
      host.ws.close();
      await once(host.ws, "close");
      await guest.wait("room", (x) => x.status === "paused");
      const resumed = await client();
      resumed.send("resume", { code: seat.code, token: seat.token });
      await resumed.wait("seat");
      assert.equal(
        (await resumed.wait("room", (x) => x.status === "playing")).match,
        room.match,
      );
      const restored = await resumed.wait("frame");
      assert.deepEqual(restored.score, point.score);
      resumed.send("leave");
      assert.equal(
        (await guest.wait("room", (x) => x.status === "finished")).winner,
        1,
      );
    } finally {
      for (const ws of clients) ws.terminate();
      await service.close();
    }
  },
);
