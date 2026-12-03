import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import { Duel } from "./duel.ts";
import { STEP, type Side } from "../src/game/match.ts";
import {
  VERSION,
  commandValid,
  type Command,
  type RoomStatus,
  type RoomState,
} from "../src/online/protocol.ts";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const sides = [0, 1] as const;
const LIFE = 15 * 60_000,
  GRACE = 30_000;
type Seat = {
  token: string;
  socket: WebSocket | null;
  ready: boolean;
  interrupted: boolean;
  rtt: number;
};
type Room = {
  code: string;
  seats: [Seat | null, Seat | null];
  status: RoomStatus;
  public: boolean;
  duel: Duel;
  winner: Side | null;
  reason: string;
  deadline: number | null;
  missing: Side | null;
  expires: number;
  last: number;
  debt: number;
  frameAt: number;
  maxTickMs: number;
};
function send(ws: WebSocket | null, message: unknown) {
  if (ws?.readyState !== WebSocket.OPEN) return;
  // A suspended/slow receiver must not retain an unbounded snapshot queue.
  if (ws.bufferedAmount > 256 * 1024) {
    ws.close(1013, "Connection too slow");
    return;
  }
  ws.send(JSON.stringify(message));
}
export class Rooms {
  private rooms = new Map<string, Room>();
  private places = new Map<WebSocket, { room: Room; side: Side }>();
  private now: () => number;
  constructor(now = () => performance.now()) {
    this.now = now;
  }
  get count() {
    return this.rooms.size;
  }
  private state(r: Room): RoomState {
    return {
      type: "room",
      status: r.status,
      public: r.public,
      connected: r.seats.map((s) => !!s?.socket),
      ready: r.seats.map((s) => !!s?.ready),
      deadline: r.deadline,
      match: r.duel.id,
      winner: r.winner,
      reason: r.reason,
    };
  }
  private broadcast(r: Room, msg: unknown) {
    for (const s of r.seats) if (s) send(s.socket, msg);
  }
  private announce(r: Room) {
    this.broadcast(r, this.state(r));
  }
  private finish(r: Room, winner: Side | null, reason: string) {
    r.status = "finished";
    r.winner = winner;
    r.reason = reason;
    r.deadline = null;
    r.expires = this.now() + LIFE;
    r.seats.forEach((s) => {
      if (s) s.ready = false;
    });
    this.announce(r);
    console.info(
      "party_result",
      JSON.stringify({
        winner,
        reason,
        bestRally: r.duel.match.bestRally,
        simulationSeconds: Math.round(r.duel.match.time),
        maxTickMs: Math.round(r.maxTickMs),
        rttMs: r.seats.map((s) => Math.round(s?.rtt ?? 0)),
        reconnectUsed: r.seats.map((s) => s?.interrupted ?? false),
      }),
    );
  }
  private remove(r: Room, reason: string) {
    this.rooms.delete(r.code);
    for (const seat of r.seats)
      if (seat?.socket) {
        this.places.delete(seat.socket);
        send(seat.socket, { type: "closed", reason });
        seat.socket.close(1000);
      }
  }
  disconnect(ws: WebSocket) {
    const place = this.places.get(ws);
    if (!place) return;
    this.places.delete(ws);
    const { room: r, side } = place,
      s = r.seats[side]!;
    if (s.socket !== ws) return;
    s.socket = null;
    s.ready = false;
    if (r.public && r.status === "waiting") {
      this.remove(
        r,
        "Your opponent left before the match. Find another opponent.",
      );
      return;
    }
    if (r.status === "playing") {
      if (s.interrupted) {
        this.finish(r, (1 - side) as Side, "Second disconnect");
        return;
      }
      s.interrupted = true;
      r.missing = side;
      r.deadline = this.now() + GRACE;
      r.status = "paused";
      r.duel.clearInputs();
    } else if (r.status === "paused" && !r.seats.some((seat) => seat?.socket)) {
      this.finish(r, null, "Both players disconnected");
      return;
    }
    this.announce(r);
  }
  rtt(ws: WebSocket, value: number) {
    const p = this.places.get(ws);
    if (p) p.room.seats[p.side]!.rtt = value;
  }
  message(ws: WebSocket, msg: Record<string, unknown>) {
    const error = (reason: string) => send(ws, { type: "error", reason });
    if (msg.v !== VERSION)
      return error("Reload to use the current game version.");
    const now = this.now();
    const place = this.places.get(ws);
    if (msg.type === "sync" && typeof msg.client === "number") {
      send(ws, { type: "sync", client: msg.client, server: now });
      return;
    }
    if (!place) {
      if (!["create", "join", "resume", "matchmake"].includes(String(msg.type)))
        return error("Join a table first.");
      let r =
        msg.type === "matchmake"
          ? [...this.rooms.values()].find(
              (candidate) =>
                candidate.public &&
                candidate.status === "waiting" &&
                !candidate.seats[1] &&
                candidate.seats[0]?.socket?.readyState === WebSocket.OPEN &&
                now < candidate.expires,
            )
          : this.rooms.get(String(msg.code));
      let side: Side = 1;
      if (msg.type === "create" || (msg.type === "matchmake" && !r)) {
        if (this.rooms.size >= 64)
          return error("All tables are busy. Try again shortly.");
        let code = "";
        do {
          code = Array.from(
            { length: 6 },
            () => alphabet[randomInt(alphabet.length)],
          ).join("");
        } while (this.rooms.has(code));
        r = {
          code,
          seats: [null, null],
          status: "waiting",
          public: msg.type === "matchmake",
          duel: new Duel(randomUUID()),
          last: now,
          debt: 0,
          frameAt: 0,
          winner: null,
          reason: "",
          deadline: null,
          missing: null,
          expires: now + (msg.type === "matchmake" ? 120000 : LIFE),
          maxTickMs: 0,
        };
        this.rooms.set(code, r);
        side = 0;
      } else if (!r || (r.status === "waiting" && now >= r.expires))
        return error(
          msg.type === "resume"
            ? "This table has closed. Any unfinished match is void."
            : "This invitation expired or the table closed.",
        );
      else if (msg.type === "resume") {
        const index = r.seats.findIndex((s) => s && s.token === msg.token);
        if (index < 0) return error("This seat could not be restored.");
        side = index as Side;
        const previous = r.seats[side]?.socket;
        if (previous) {
          // A valid seat token can reclaim a half-open connection immediately.
          // Detach the old socket first, so it can never submit duplicate inputs
          // or disconnect the replacement. Normal interruption limits still apply.
          if (r.public && r.status === "waiting") {
            this.places.delete(previous);
            r.seats[side]!.socket = null;
          } else this.disconnect(previous);
          send(previous, {
            type: "closed",
            reason: "This seat reconnected in another tab.",
          });
          previous.close(1000, "Seat reconnected");
        }
        if (r.status === "paused" && now >= (r.deadline ?? Infinity))
          this.finish(r, (1 - side) as Side, "Reconnect time expired");
      } else if (msg.type === "join" && r.public)
        return error("Use Find an opponent to join the public queue.");
      else if (r.seats[1] || r.status !== "waiting")
        return error("This table already has two players.");
      const seat = r.seats[side] ?? {
        token: randomBytes(24).toString("base64url"),
        ready: false,
        interrupted: false,
        rtt: 100,
        socket: null,
      };
      if (msg.type === "resume") r.duel.resumeSeat(side);
      seat.socket = ws;
      r.seats[side] = seat;
      this.places.set(ws, { room: r, side });
      send(ws, { type: "seat", code: r.code, side, token: seat.token });
      if (r.status === "paused" && r.seats.every((s) => s?.socket)) {
        r.duel.match.replayPoint();
        r.duel.clearInputs();
        r.status = "playing";
        r.deadline = null;
        r.missing = null;
        r.last = now;
        r.debt = 0;
      }
      this.announce(r);
      if (r.status === "playing" || r.status === "finished")
        this.broadcast(r, r.duel.frame(now));
      return;
    }
    const { room: r, side } = place;
    if (msg.type === "cancel" && side === 0 && r.status === "waiting") {
      this.remove(r, "The host canceled this invitation.");
      return;
    }
    if (msg.type === "leave") {
      if (r.status === "waiting" && side === 1) {
        r.seats[1] = null;
        if (r.public) {
          r.seats[0]!.ready = false;
          r.expires = now + 120000;
        }
        this.places.delete(ws);
        this.announce(r);
        return;
      }
      if (r.status === "playing" || r.status === "paused")
        this.finish(r, (1 - side) as Side, "Opponent left the match");
      else if (r.status === "waiting") this.remove(r, "Table closed.");
      return;
    }
    if (
      msg.type === "ready" &&
      (r.status === "waiting" || r.status === "finished")
    ) {
      r.seats[side]!.ready = true;
      if (r.seats.every((s) => s?.socket && s.ready)) {
        if (r.status === "finished") r.duel = new Duel(randomUUID());
        for (const s of r.seats) {
          s!.interrupted = false;
          s!.ready = false;
        }
        r.status = "playing";
        r.maxTickMs = 0;
        r.missing = null;
        r.winner = null;
        r.reason = "";
        r.last = now;
        r.debt = 0;
        r.frameAt = 0;
      }
      this.announce(r);
      return;
    }
    if (
      msg.type === "input" &&
      r.status === "playing" &&
      commandValid(msg as unknown as Command)
    )
      r.duel.accept(side, msg as unknown as Command, now, r.seats[side]!.rtt);
  }
  tick() {
    const now = this.now();
    for (const r of this.rooms.values()) {
      if (r.status === "paused" && now >= (r.deadline ?? Infinity)) {
        this.finish(r, (1 - r.missing!) as Side, "Reconnect time expired");
        continue;
      }
      if (r.status !== "playing") {
        if (r.status !== "paused" && now >= r.expires)
          this.remove(
            r,
            r.public
              ? "Search ended. Find another opponent or play the CPU."
              : "Invitation expired.",
          );
        continue;
      }
      r.debt += Math.min(0.15, (now - r.last) / 1000);
      r.last = now;
      const started = performance.now();
      while (r.debt >= STEP) {
        r.duel.step();
        r.debt -= STEP;
      }
      r.maxTickMs = Math.max(r.maxTickMs, performance.now() - started);
      if (now - r.frameAt >= 1000 / 30 - 1 || r.duel.match.phase === "match") {
        r.frameAt = now;
        this.broadcast(r, r.duel.frame(now));
      }
      if (r.duel.match.phase === "match")
        this.finish(r, r.duel.match.winner, "Match complete");
    }
  }
}
