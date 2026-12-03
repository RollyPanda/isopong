import { Match, STEP, type PlayerFrame, type Side } from "../src/game/match.ts";
import { StrokeControl, shotSource } from "../src/game/stroke.ts";
import { FootworkMotor } from "../src/player/footwork.ts";
import { contactBodyTarget } from "../src/game/contact-evaluation.ts";
import {
  integrateFlight,
  tableContact,
  bounceFlight,
  netContact,
  collideNet,
  SURFACE,
} from "../src/game/ball-physics.ts";
import {
  INPUT_LEAD,
  FORECAST_HZ,
  type Command,
  type Snapshot,
} from "../src/online/protocol.ts";

const sides = [0, 1] as const;
const sign = (s: Side) => (s === 0 ? 1 : -1);
function controller(side: Side) {
  const frame: PlayerFrame = {
    x: 0,
    z: 2.9 * sign(side),
    vx: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.42,
    stroke: null,
  };
  return {
    frame,
    motor: new FootworkMotor(),
    stroke: new StrokeControl(),
    dx: 0,
    dz: 0,
  };
}
export class Duel {
  readonly match = new Match(44);
  readonly players = [controller(0), controller(1)] as const;
  readonly id: string;
  private pending: { side: Side; input: Command; time: number }[] = [];
  private events: Snapshot["events"] = [];
  private eventId = 0;
  private lastSeq = [-1, -1];
  private nextInput = [0, 0];
  constructor(id: string) {
    this.id = id;
    this.match.newMatch();
  }
  resumeSeat(side: Side) {
    this.lastSeq[side] = -1;
  }
  clearInputs() {
    this.pending = [];
    this.nextInput = [0, 0];
    for (const p of this.players) {
      p.dx = p.dz = 0;
      p.frame.stroke = null;
      p.stroke.cancel();
    }
  }
  accept(side: Side, input: Command, now: number, rtt: number) {
    if (
      input.match !== this.id ||
      input.rally !== this.match.rallyId ||
      input.seq <= this.lastSeq[side]
    )
      return;
    this.lastSeq[side] = input.seq;
    // Only the measured transport budget can backdate a command. Play at a
    // fixed input lead, so 30/80/150 ms RTT use identical timing windows.
    const age = Math.max(
      0,
      Math.min((now - input.at) / 1000, Math.min(0.1, rtt / 2000 + 0.018)),
    );
    const time = Math.max(
      this.nextInput[side],
      this.match.time + INPUT_LEAD - age,
    );
    this.nextInput[side] = time;
    this.pending.push({ side, input, time });
    this.pending.sort((a, b) => a.time - b.time);
  }
  private apply(side: Side, i: Command, time: number) {
    if (i.rally !== this.match.rallyId) return;
    const p = this.players[side],
      f = p.frame,
      s = sign(side),
      m = this.match;
    p.dx = i.dx;
    p.dz = i.dz;
    f.yaw = i.yaw * s;
    f.pitch = i.pitch;
    if (i.action === "clear") {
      p.stroke.cancel();
      f.stroke = null;
      return;
    }
    if (i.action === "move") return;
    const source = shotSource(i.recipe);
    if (i.action === "press") {
      if (m.phase === "ready" && m.server === side && i.recipe === "topspin") {
        const shot = new StrokeControl().tap(time, "topspin", f);
        this.spin(shot, p.dx, p.dz);
        m.action({ x: f.x - s * 0.25, y: 1.18, z: f.z - s * 0.48 }, shot);
      } else if (m.phase === "rally" && !p.stroke.charging) {
        p.stroke.recipe = i.recipe;
        p.stroke.begin(time, source);
      }
    } else {
      const shot = p.stroke.release(time, source, f);
      if (shot && m.phase === "rally" && m.lastHitter !== side) {
        this.spin(shot, p.dx, p.dz);
        f.stroke = shot;
      }
    }
  }
  private spin(
    shot: NonNullable<PlayerFrame["stroke"]>,
    dx: number,
    dz: number,
  ) {
    if (!dx && !dz) return;
    shot.directionalSpin = true;
    shot.spin = dz < 0 ? "topspin" : dz > 0 ? "backspin" : "flat";
    shot.sideSpin = -dx * (0.55 + shot.power * 0.45);
  }
  step() {
    const m = this.match;
    while (this.pending.length && this.pending[0].time <= m.time + STEP) {
      const c = this.pending.shift()!;
      this.apply(c.side, c.input, c.time);
    }
    if (m.phase === "game" && m.phaseTime >= 1.65) m.action(m.position);
    for (const side of sides) {
      const p = this.players[side],
        f = p.frame,
        s = sign(side);
      const contact = m.plannedPlayerContact(side);
      const target = contact
        ? contactBodyTarget(contact, side, p.stroke.recipe)
        : { x: 0, z: s * 2.9 };
      if (p.dx || p.dz) {
        target.x = f.x + p.dx * s;
        target.z = f.z + p.dz * s;
      }
      const pos = p.motor.step(
        f,
        target,
        STEP,
        side,
        1,
        m.recoveryRemaining(side) > 0,
      );
      Object.assign(f, pos, {
        vx: p.motor.velocity.x,
        vz: p.motor.velocity.z,
        selected: p.stroke.recipe,
        charge: p.stroke.chargeLevel(m.time),
        preparedFor: p.stroke.charging ? m.time - p.stroke.beganAt : 0,
      });
    }
    const server = this.players[m.server].frame,
      s = sign(m.server);
    m.update(
      STEP,
      this.players[0].frame,
      { x: server.x - s * 0.25, y: 1.18, z: server.z - s * 0.48 },
      this.players[1].frame,
    );
    for (const event of m.drainEvents())
      this.events.push({ ...event, id: ++this.eventId, at: m.time });
    for (const p of this.players) {
      p.frame.stroke = null;
      if (m.phase !== "rally") p.stroke.cancel();
    }
  }
  frame(now: number): Snapshot {
    const m = this.match,
      receiver = (1 - m.lastHitter) as Side;
    const cue =
      m.phase === "rally"
        ? m.releaseIn(this.players[receiver].frame, 0, receiver)
        : null;
    const assessment = m.assessment(receiver, this.players[receiver].frame);
    const future = [{ ...m.position }];
    if (m.phase === "rally" || m.phase === "toss") {
      const f = {
        position: { ...m.position },
        velocity: { ...m.velocity },
        spin: m.spin,
        sideSpin: m.sideSpin,
      };
      // Server-sampled trajectory keeps the rendered ball and release clock on
      // the same timeline while the packet crosses the network.
      for (let step = 1; step <= 52; step++) {
        const old = { ...f.position };
        integrateFlight(f, STEP);
        const net = netContact(old, f.position);
        if (net) collideNet(f, net);
        if (tableContact(old, f.position) && f.velocity.y < 0) {
          f.position.y = SURFACE + (SURFACE - f.position.y) * 0.88;
          bounceFlight(f);
        }
        if (step % Math.round(1 / (FORECAST_HZ * STEP)) === 0)
          future.push({ ...f.position });
      }
    }
    return {
      type: "frame",
      match: this.id,
      at: now,
      time: m.time,
      rally: m.rallyId,
      phase: m.phase,
      score: [...m.score],
      games: [...m.games],
      server: m.server,
      winner: m.winner,
      count: m.rally,
      bodies: this.players.map(({ frame: f, stroke }) => ({
        x: f.x,
        z: f.z,
        vx: f.vx ?? 0,
        vz: f.vz ?? 0,
        recipe: stroke.recipe,
        charge: stroke.chargeLevel(m.time),
      })),
      ball: { ...m.position },
      spin: m.spin,
      sideSpin: m.sideSpin,
      future,
      contactAt: cue === null ? null : m.time + cue,
      timing: {
        good: assessment.goodTolerance,
        reachable: assessment.canPrepare,
      },
      lastHitter: m.lastHitter,
      reason: m.pointText,
      events: this.events.splice(0),
    };
  }
}
