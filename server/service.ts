import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { Rooms } from "./rooms.ts";

export function createPartyServer() {
  const rooms = new Rooms();
  const server = createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ service: "isopong-private-v1", rooms: rooms.count }),
      );
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  const sockets = new WebSocketServer({
    server,
    path: "/play",
    maxPayload: 2048,
    perMessageDeflate: false,
  });
  sockets.on("connection", (ws) => {
    let start = performance.now(),
      count = 0,
      ping = 0,
      lastPong = start;
    ws.on("error", () => ws.terminate());
    ws.on("pong", () => {
      lastPong = performance.now();
      rooms.rtt(ws, lastPong - ping);
    });
    function heartbeat() {
      ping = performance.now();
      if (ping - lastPong > 20000) ws.terminate();
      else ws.ping();
    }
    heartbeat();
    const timer = setInterval(heartbeat, 3000);
    ws.on("message", (data) => {
      const now = performance.now();
      if (now - start > 1000) {
        start = now;
        count = 0;
      }
      if (++count > 120) {
        ws.close(1008, "Input rate exceeded");
        return;
      }
      try {
        const msg = JSON.parse(data.toString());
        if (msg && typeof msg === "object") rooms.message(ws, msg);
      } catch {
        ws.close(1007, "Invalid message");
      }
    });
    ws.on("close", () => {
      clearInterval(timer);
      rooms.disconnect(ws);
    });
  });
  const tick = setInterval(() => rooms.tick(), 1000 / 120);
  tick.unref();
  return {
    server,
    close: async () => {
      clearInterval(tick);
      for (const ws of sockets.clients) ws.terminate();
      await new Promise<void>((resolve, reject) =>
        sockets.close((error) => (error ? reject(error) : resolve())),
      );
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
