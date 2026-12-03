import {
  evaluateContact,
  evaluatedTiming,
  resolveContactStroke,
  contactBodyTarget,
} from "./contact-evaluation.ts";
import type { ContactAssessment } from "./contact-evaluation.ts";
import { chooseCPURecipe, cpuTimingError } from "./cpu.ts";
import {
  CPU_CONFIG,
  CPU_TRAINING_CONFIG,
  SHOT_TUNING,
  PRACTICE_FEEDS,
} from "./balance.ts";
import type { ShotRecipe, PracticePattern } from "./balance.ts";
import { FootworkMotor } from "../player/footwork.ts";
import { FOOTWORK_CONFIG, RETURN_TIMING, FOCUS_CONFIG } from "./balance.ts";
import { resolveMovement } from "../player/physics.ts";
import { reachSolution, selectStroke, sweptPaddleContact } from "./contact.ts";
import type { StrokeType } from "./contact.ts";
import { BALL_RADIUS, TABLE, PLAYER } from "../core/config.ts";
import {
  SURFACE,
  integrateFlight,
  bounceFlight,
  strokeFlight,
  aimTarget,
  serveFlight,
  netContact,
  collideNet,
  tableContact,
  predictContact,
  predictLanding,
} from "./ball-physics.ts";
import type { V3, Prediction } from "./ball-physics.ts";
export type { V3 } from "./ball-physics.ts";
import { WINDUP, TIMING_WINDOW, timingQuality, timingLabel } from "./stroke.ts";
import type { Stroke, Spin } from "./stroke.ts";

export type Side = 0 | 1;
export type Phase = "ready" | "toss" | "rally" | "point" | "game" | "match";
export type Difficulty = "beginner" | "club" | "expert";
export interface PlayerFrame {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  stroke: Stroke | null;
  vx?: number;
  vz?: number;
  selected?: ShotRecipe;
  charge?: number;
  preparedFor?: number;
}
export interface Contact {
  side: Side;
  position: V3;
  backhand: boolean;
  at: number;
  power: number;
  spin: Spin;
  quality: number;
  error: number;
  strokeType?: StrokeType;
  paddleDistance?: number;
  focusId?: number;
  assessment?: ContactAssessment;
  paddleAngle?: number;
  duration?: number;
}
export interface MatchEvent {
  kind:
    | "paddle"
    | "bounce"
    | "net"
    | "point"
    | "let"
    | "game"
    | "match"
    | "whiff"
    | "focus";
  side?: Side;
  position: V3;
  text?: string;
  power?: number;
  spin?: Spin;
  quality?: number;
  speed?: number;
  spinAmount?: number;
  cleanRun?: number;
  perfectReturn?: boolean;
  strokeType?: import("./contact.ts").StrokeType;
}
export const STEP = 1 / 240;
const sign = (side: Side) => (side === 0 ? 1 : -1);
const other = (side: Side): Side => (side === 0 ? 1 : 0);
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const clone = (v: V3): V3 => ({ ...v });
/** Seeded, fixed-step local match simulation. Rendering and input never own the ball. */
export class Match {
  phase: Phase = "ready";
  score: [number, number] = [0, 0];
  games: [number, number] = [0, 0];
  server: Side = 0;
  startingServer: Side = 0;
  winner: Side | null = null;
  position: V3 = { x: -0.29, y: 1.25, z: 1.89 };
  velocity: V3 = { x: 0, y: 0, z: 0 };
  spin = 0;
  sideSpin = 0;
  practice = false;
  practicePattern: PracticePattern = "rally";
  feedSpinScale = 1;
  private feedIndex = 0;
  private initialSeed: number;
  private readyAt: [number, number] = [0, 0];
  private flightStartedAt = 0;
  lastAssessment: [ContactAssessment | null, ContactAssessment | null] = [
    null,
    null,
  ];
  lastOutgoing = { velocity: { x: 0, y: 0, z: 0 }, spin: 0, sideSpin: 0 };
  private lastPlayer: { x: number; z: number } | null = null;
  private playerVelocity = { x: 0, z: 0 };

  aiStroke: Stroke | null = null;
  private aiAttempted = false;
  predictedLanding: Prediction | null = null;
  actualLanding: V3 | null = null;
  physicsSteps = 0;
  rallyId = 0;
  private aiMotor = new FootworkMotor();
  focusReservation: {
    activationId: number;
    rallyId: number;
    plane: number;
    committed: boolean;
    early?: boolean;
  } | null = null;
  private focusContacts = new Set<number>();
  previousPosition: V3 = { ...this.position };
  get inputClock() {
    return this.time + this.accumulator;
  }
  get renderAlpha() {
    return this.accumulator / STEP;
  }
  private automaticServe: Stroke | null = null;
  private heldBall: V3 = { x: 0, y: 1.25, z: 1.89 };
  aiX = 0.08;
  aiZ = -2.9;
  private aiTargetZ = -2.9;
  aiTarget = 0.08;
  aiClock = 0;
  time = 0;
  phaseTime = 0;
  rally = 0;
  bestRally = 0;
  cleanRun = 0;
  bestCleanRun = 0;
  lastHitter: Side = 0;
  bounces = 0;
  serveStage: 0 | 1 | 2 = 0;
  isServe = false;
  touchedNet = false;
  netRebound = false;
  contact: Contact | null = null;
  pointText = "";
  difficulty: Difficulty = "beginner";
  readonly events: MatchEvent[] = [];
  private accumulator = 0;
  private seed: number;
  private flightAge = 0;
  private pendingStroke: Stroke | null = null;
  private seenStroke = -1;
  private seenFarStroke = -1;
  private farHuman: PlayerFrame | null = null;
  private farCleanRun = 0;
  private swingSide: Side = 0;
  private nextSwingAt = 0;
  private contactOpportunityAt: number | null = null;
  private playerMistake = "";
  private strikePlane: number | null = null;
  private playerContactPoint: V3 | null = null;
  feedback: {
    at: number;
    label: string;
    error: number;
    quality: number;
    power: number;
    spin: Spin;
    contact: boolean;
    context?: ContactAssessment;
    variation?: import("./balance.ts").ShotVariation;
    reason?: string;
    position?: V3;
  } | null = null;
  constructor(seed = 7319) {
    this.seed = this.initialSeed = seed;
  }
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  private emit(kind: MatchEvent["kind"], side?: Side, text?: string) {
    this.events.push({
      kind,
      side,
      position: clone(this.position),
      text,
      speed: Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z),
      spinAmount: this.spin,
      strokeType: this.contact?.strokeType,
      ...(kind === "paddle" && this.contact
        ? {
            power: this.contact.power,
            spin: this.contact.spin,
            quality: this.contact.quality,
            cleanRun: side === 0 ? this.cleanRun : this.farCleanRun,
            perfectReturn:
              this.contact.strokeType !== "serve" &&
              (side === 0 ? this.cleanRun : this.farCleanRun) > 0 &&
              this.contact.quality === 1,
          }
        : {}),
    });
  }
  drainEvents() {
    return this.events.splice(0);
  }
  newMatch() {
    this.seed = this.initialSeed;
    this.feedIndex = 0;
    this.aiClock = 0;
    this.predictedLanding = null;
    this.actualLanding = null;
    this.readyAt = [0, 0];
    this.lastAssessment = [null, null];
    this.lastPlayer = null;
    this.score = [0, 0];
    this.games = [0, 0];
    this.server = this.startingServer = this.practice ? 1 : 0;
    this.nextSwingAt = 0;
    this.winner = null;
    this.bestRally = this.rally = 0;
    this.aiMotor.reset();
    this.aiX = this.aiTarget = 0.08;
    this.aiZ = this.aiTargetZ = -2.9;
    this.resetPoint();
  }
  /** Replay the interrupted point, retaining completed points, games and service order. */
  replayPoint() {
    if (this.phase === "rally" || this.phase === "toss") this.resetPoint();
  }
  private resetPoint() {
    this.farCleanRun = 0;
    this.rallyId++;
    this.focusReservation = null;
    this.focusContacts.clear();
    this.phase = "ready";
    this.phaseTime = 0;
    this.rally = 0;
    this.cleanRun = this.bestCleanRun = 0;
    this.contact = null;
    this.velocity = { x: 0, y: 0, z: 0 };
    this.spin = 0;
    this.sideSpin = 0;
    this.automaticServe = null;
    this.aiStroke = null;
    this.aiAttempted = false;
    this.bounces = 0;
    this.serveStage = 0;
    this.isServe = false;
    this.touchedNet = false;
    this.netRebound = false;
    this.pointText = "";
    this.flightAge = 0;
    this.accumulator = 0;
    this.pendingStroke = null;
    this.contactOpportunityAt = null;
    this.strikePlane = null;
    this.playerContactPoint = null;
    this.playerMistake = "";
    this.feedback = null;
  }
  /** Begin a toss. Player serves require a released stroke; AI serves are automatic. */
  action(heldBall: V3, automaticServe: Stroke | null = null) {
    if (this.phase === "match") {
      this.newMatch();
      return;
    }
    if (this.phase === "game") {
      this.score = [0, 0];
      this.startingServer = other(this.startingServer);
      this.server = this.startingServer;
      this.winner = null;
      this.resetPoint();
      return;
    }
    if (this.phase === "point") this.resetPoint();
    if (this.phase !== "ready") return;
    this.automaticServe = automaticServe;
    this.phase = "toss";
    this.phaseTime = 0;
    this.lastHitter = this.server;
    this.pendingStroke = null;
    this.contactOpportunityAt = null;
    this.strikePlane = null;
    this.playerContactPoint = null;
    this.position =
      this.server === 0 || this.farHuman
        ? clone(heldBall)
        : { x: this.aiX, y: 1.25, z: this.aiZ + 0.5 };
    // A short toss crosses from the serving palm toward the paddle.
    this.velocity = {
      x: this.server === 0 ? 0.88 : this.farHuman ? -0.88 : 0,
      y: 1.9,
      z: 0,
    };
  }
  update(
    dt: number,
    player: PlayerFrame,
    heldBall: V3,
    farHuman: PlayerFrame | null = null,
  ) {
    this.farHuman = farHuman;
    if (farHuman) {
      this.aiX = farHuman.x;
      this.aiZ = farHuman.z;
    }
    this.events.length = 0;
    if (dt > 0) {
      this.playerVelocity = {
        x:
          player.vx ??
          (this.lastPlayer ? (player.x - this.lastPlayer.x) / dt : 0),
        z:
          player.vz ??
          (this.lastPlayer ? (player.z - this.lastPlayer.z) / dt : 0),
      };
      this.lastPlayer = { x: player.x, z: player.z };
    }
    this.heldBall = { ...heldBall };
    if (this.phase === "ready") {
      this.position =
        this.server === 0 || this.farHuman
          ? clone(heldBall)
          : { x: this.aiX, y: 1.25, z: this.aiZ + 0.5 };
    }
    this.accumulator += Math.min(dt, 0.1);
    while (this.accumulator + 1e-10 >= STEP) {
      if (
        this.focusReservation &&
        !this.focusReservation.committed &&
        this.bounces === 1 &&
        this.velocity.z > 0 &&
        (this.focusReservation.plane - this.position.z) / this.velocity.z <=
          STEP * 1.6
      ) {
        this.accumulator = 0;
        break;
      }
      this.accumulator -= STEP;
      this.step(STEP, player);
    }
  }
  private step(dt: number, player: PlayerFrame) {
    this.previousPosition = { ...this.position };
    this.time += dt;
    this.physicsSteps++;
    this.phaseTime += dt;
    const receiver = other(this.lastHitter);
    const activeSeat = this.phase === "toss" ? this.server : receiver;
    // An off-turn solo release must never arm a return on a later ball.
    if (!this.farHuman && activeSeat !== 0 && player.stroke)
      this.seenStroke = player.stroke.id;
    const human = activeSeat === 0 ? player : this.farHuman;
    if (
      human?.stroke &&
      human.stroke.id !==
        (activeSeat === 0 ? this.seenStroke : this.seenFarStroke)
    ) {
      if (activeSeat === 0) this.seenStroke = human.stroke.id;
      else this.seenFarStroke = human.stroke.id;
      if (this.phase === "toss" || this.phase === "rally") {
        this.pendingStroke = { ...human.stroke };
        this.swingSide = activeSeat;
        if (this.phase === "rally" && this.pendingStroke.recipe)
          this.evaluateRelease(this.pendingStroke, player, activeSeat);
      }
    }
    if (!this.farHuman) this.moveCPU(dt, player);
    if (this.phase === "point") {
      if (this.netRebound) {
        const previous = clone(this.position);
        this.integrate(dt);
        if (tableContact(previous, this.position) && this.velocity.y < 0) {
          this.position.y = SURFACE + (SURFACE - this.position.y) * 0.88;
          bounceFlight(this);
          this.emit("bounce");
        }
        if (this.position.y < BALL_RADIUS) {
          this.position.y = BALL_RADIUS;
          this.velocity = { x: 0, y: 0, z: 0 };
        }
      }
      if (this.phaseTime >= (this.practice ? 0.65 : 1.65)) this.resetPoint();
      return;
    }
    if (this.practice && this.phase === "ready" && this.phaseTime > 0.5) {
      this.server = 1;
      if (this.practicePattern === "rally") this.action(this.heldBall);
      else this.startPracticeFeed();
    }
    if (
      this.phase === "ready" ||
      this.phase === "game" ||
      this.phase === "match"
    )
      return;
    if (this.phase === "toss") {
      this.integrate(dt);
      if (this.server === 1 && !this.farHuman && this.phaseTime >= 0.38) {
        this.serve(this.aiShot(true, player), 0);
      } else if (
        (this.server === 0 || this.farHuman) &&
        this.automaticServe &&
        this.phaseTime >= 0.38
      ) {
        this.serve(this.automaticServe, 0);
      } else if (this.server === 0 && !this.automaticServe) {
        const idealAt = this.time - this.phaseTime + 0.38;
        const shot = this.pendingStroke;
        if (shot && this.time >= shot.releasedAt + WINDUP) {
          const error = shot.releasedAt + WINDUP - idealAt;
          if (Math.abs(error) > TIMING_WINDOW)
            this.whiff(shot, error, error < 0 ? "TOO EARLY" : "TOO LATE");
          else if (this.time >= idealAt) this.serve(shot, error);
        }
        if (this.phase === "toss" && this.phaseTime > 0.68)
          this.award(1, "Missed serve — release at the timing cue");
      }
      return;
    }
    this.flightAge += dt;
    const previous = clone(this.position);
    this.integrate(dt);
    const net = netContact(previous, this.position);
    if (net) {
      collideNet(this, net);
      this.strikePlane = null;
      this.contactOpportunityAt = null;
      this.playerContactPoint = null;
      this.emit("net");
      if (net.tape) {
        if (this.isServe && this.serveStage === 1) this.touchedNet = true;
      } else {
        const rebound = clone(this.velocity);
        this.award(other(this.lastHitter), "Into the net");
        this.velocity = rebound;
        this.netRebound = true;
        return;
      }
    }
    const table = tableContact(previous, this.position);
    if (table && this.velocity.y < 0) {
      this.position.y = SURFACE + (SURFACE - this.position.y) * 0.88;
      bounceFlight(this);
      this.actualLanding = { ...table };
      this.emit("bounce");
      this.tableBounce(table.z > 0 ? 0 : 1);
      if (this.phase !== "rally") return;
    }
    if (this.bounces === 1 && this.serveStage === 2) {
      if (
        (receiver === 0 || this.farHuman) &&
        this.velocity.z * sign(receiver) > 0
      ) {
        const plane = this.focusReservation?.plane ?? this.returnPlane();
        const remaining = (plane - this.position.z) / this.velocity.z;
        const idealAt = this.contactOpportunityAt ?? this.time + remaining;
        if (
          (previous.z - plane) * sign(receiver) <= 0 &&
          (this.position.z - plane) * sign(receiver) >= 0
        )
          this.contactOpportunityAt = idealAt;
        const shot = this.pendingStroke;
        if (shot && this.time >= shot.releasedAt + (shot.startup ?? WINDUP)) {
          const rawError =
            shot.timingError ??
            shot.releasedAt + (shot.startup ?? WINDUP) - idealAt;
          const context = shot.recipe
            ? this.assessment(receiver, player, shot, true)
            : null;
          const window = shot.releaseWindow;
          const buffer =
            window?.miss ?? context?.missTolerance ?? TIMING_WINDOW;
          const late = buffer;
          const error = rawError;
          if (rawError < -buffer)
            this.whiff(shot, rawError, shot.recipe ? "EARLY" : "TOO EARLY");
          else if (remaining <= 0.005) {
            if (rawError > late || remaining < -late)
              this.whiff(shot, rawError, shot.recipe ? "LATE" : "TOO LATE");
            else if (!this.canReach(receiver, player))
              this.whiff(shot, error, "OUT OF REACH");
            else {
              const paddle = {
                x: this.position.x,
                y: this.position.y,
                z: plane,
              };
              const sweep = sweptPaddleContact(
                previous,
                this.position,
                paddle,
                {
                  ...this.position,
                  z:
                    plane +
                    clamp(
                      this.position.z - plane,
                      shot.kind === "defensive" ? -0.6 : -0.24,
                      shot.kind === "defensive" ? 0.6 : 0.24,
                    ),
                },
              );
              if (sweep.hit) {
                this.hit(receiver, player, shot, error);
                return;
              }
              this.whiff(shot, error, "TOO LATE");
            }
          }
        }
      }
      if (
        !this.farHuman &&
        !this.aiAttempted &&
        this.lastHitter === 0 &&
        this.velocity.z < 0 &&
        previous.z >= this.returnPlane() - 0.14 &&
        this.position.z <= this.returnPlane() + 0.06
      ) {
        if (this.canReach(1, player)) {
          const preview = this.assessment(
            1,
            player,
            this.aiStroke ?? undefined,
            true,
          );
          this.aiAttempted = true;
          const jitter = this.practice
            ? 0
            : cpuTimingError(
                preview,
                this.difficulty,
                this.random(),
                this.random(),
                this.random(),
              );
          if (evaluatedTiming(jitter, preview).valid)
            this.hit(1, player, undefined, jitter);
          else {
            this.aiStroke = null;
            this.emit(
              "whiff",
              1,
              jitter < 0 ? "Opponent swung early" : "Opponent swung late",
            );
          }
          return;
        }
      }
    }
    if (this.pendingStroke) {
      // A queued return must survive until its contact window, including a receiver bounce.
      const expiresAt = Math.max(
        this.pendingStroke.releasedAt + 0.3,
        (this.contactOpportunityAt ?? -Infinity) + 0.2,
      );
      if (this.time > expiresAt)
        this.whiff(
          this.pendingStroke,
          -0.3,
          this.contactOpportunityAt === null ? "TOO EARLY" : "TOO LATE",
        );
    }
    const p = this.position;
    const belowTableOutside =
      p.y < SURFACE - 0.04 &&
      (Math.abs(p.x) > TABLE.width / 2 || Math.abs(p.z) > TABLE.length / 2);
    if (
      p.y < BALL_RADIUS ||
      Math.abs(p.z) > 4.2 ||
      Math.abs(p.x) > 3.5 ||
      belowTableOutside ||
      this.flightAge > 5
    ) {
      const legal = this.serveStage === 2 && this.bounces === 1;
      this.award(
        legal ? this.lastHitter : other(this.lastHitter),
        legal
          ? this.lastHitter === 1
            ? this.playerMistake || "No swing — click near contact"
            : "Missed return"
          : "Ball out",
      );
    }
  }
  private moveCPU(dt: number, player: PlayerFrame) {
    const cfg =
      this.practice && this.difficulty === "beginner"
        ? { ...CPU_CONFIG.beginner, ...CPU_TRAINING_CONFIG }
        : CPU_CONFIG[this.difficulty];
    this.aiClock += dt;
    if (this.aiClock >= cfg.reaction) {
      this.aiClock = 0;
      const incoming = this.phase === "rally" && this.velocity.z < 0;
      const plane = incoming ? this.returnPlane() : -2.4;
      const forecast = incoming
        ? predictContact(this, plane, this.bounces === 1 ? 0 : 1)
        : null;
      if (forecast) {
        const target = contactBodyTarget(
          forecast.position,
          1,
          this.aiStroke?.recipe ?? "topspin",
        );
        this.aiTargetZ = target.z;
        this.aiTarget = target.x;
        if (!this.aiStroke && !this.aiAttempted)
          this.aiStroke = this.aiShot(false, player);
      } else if (!incoming) {
        const ready = this.recoveryTarget(1, player);
        this.aiTargetZ = ready.z;
        this.aiTarget = ready.x;
      }
    }
    const ai = this.aiMotor.step(
      { x: this.aiX, z: this.aiZ },
      { x: this.aiTarget, z: this.aiTargetZ },
      dt,
      1,
      cfg.speed / FOOTWORK_CONFIG.maximumLateralSpeed,
      this.time < this.readyAt[1],
    );
    this.aiX = ai.x;
    this.aiZ = ai.z;
  }
  private integrate(dt: number) {
    integrateFlight(this, dt);
  }
  private serve(shot: Stroke, error: number) {
    const s = sign(this.server),
      quality = timingQuality(error);
    this.position.x = clamp(this.position.x, -0.48, 0.48);
    this.position.z =
      this.server === 0 || this.farHuman
        ? s * Math.max(1.65, s * this.heldBall.z)
        : Math.min(-1.65, this.aiZ + 0.5);
    this.position.y = clamp(this.position.y, 1.19, 1.35);
    const flight = serveFlight(this.position, shot, error);
    this.velocity = flight.velocity;
    this.spin = flight.spin;
    this.sideSpin = flight.sideSpin ?? 0;
    this.phase = "rally";
    this.phaseTime = 0;
    this.flightAge = 0;
    this.flightStartedAt = this.time;
    this.isServe = true;
    this.serveStage = 0;
    this.bounces = 0;
    this.touchedNet = false;
    this.contact = {
      side: this.server,
      position: clone(this.position),
      backhand:
        (this.position.x - (this.server === 0 ? shot.aim.x : this.aiX)) *
          (this.server === 0 ? 1 : -1) <
        -0.1,
      strokeType: "serve",
      at: this.time,
      power: shot.power,
      spin: shot.spin,
      quality,
      error,
    };
    this.pendingStroke = null;
    if (this.server === 0 && !this.automaticServe)
      this.setFeedback(shot, error);
    this.emit("paddle", this.server);
  }
  private tableBounce(side: Side) {
    if (this.isServe && this.serveStage < 2) {
      const expected =
        this.serveStage === 0 ? this.lastHitter : other(this.lastHitter);
      if (side !== expected) {
        this.award(other(this.lastHitter), "Service fault");
        return;
      }
      this.serveStage = (this.serveStage + 1) as 1 | 2;
      if (this.serveStage === 2) {
        this.bounces = 1;
        if (this.touchedNet) {
          this.phase = "point";
          this.phaseTime = 0;
          this.pointText = "Let — serve again";
          this.emit("let", this.server, this.pointText);
        }
      }
      return;
    }
    if (side === this.lastHitter) {
      this.award(other(this.lastHitter), "Wrong side of the table");
      return;
    }
    this.bounces++;
    if (this.bounces > 1) this.award(this.lastHitter, "Double bounce");
  }
  /** Commit one ball-defined contact line per flight. Footwork never moves the timing gate. */
  private returnPlane(): number {
    if (this.strikePlane !== null) return this.strikePlane;
    const side = this.lastHitter === 1 ? 1 : -1;
    // Use the same reference depth for every player, regardless of their current movement.
    let preferred = PLAYER.startZ - FOOTWORK_CONFIG.contactLead;
    const required = this.isServe
      ? 2 - this.serveStage
      : this.bounces === 1
        ? 0
        : 1;
    if (!this.isServe && this.bounces === 0) {
      const bounce = predictLanding(this);
      if (Math.abs(bounce.z) > 1.05 && Math.abs(bounce.z) <= TABLE.length / 2)
        preferred = 2.65;
    }
    const near = predictContact(this, side * preferred, required, required);
    if (near && near.position.y > FOOTWORK_CONFIG.maximumContactHeight) {
      for (let depth = preferred + 0.12; depth <= 3.7; depth += 0.12) {
        const p = predictContact(this, side * depth, required, required);
        if (p && p.position.y >= 0.85 && p.position.y <= 1.85) {
          preferred = depth;
          break;
        }
      }
    }
    const nearest = 0.55;
    let chosen = preferred,
      bestHeightError = Infinity;
    for (let depth = preferred; depth >= nearest; depth -= 0.06) {
      const prediction = predictContact(
        this,
        side * depth,
        this.isServe ? 2 - this.serveStage : this.bounces === 1 ? 0 : 1,
        this.isServe ? 2 - this.serveStage : this.bounces === 1 ? 0 : 1,
      );
      if (
        prediction &&
        prediction.after >= 0 &&
        prediction.position.y >= FOOTWORK_CONFIG.minimumContactHeight &&
        prediction.position.y <= 1.8
      ) {
        if ((side === 1 || this.farHuman) && depth === preferred) {
          chosen = depth;
          break;
        }
        if (Math.abs(prediction.position.y - 1) < bestHeightError) {
          bestHeightError = Math.abs(prediction.position.y - 1);
          chosen = depth;
        }
        if (!this.farHuman && side === -1 && prediction.position.y >= 1.0) {
          chosen = depth;
          break;
        }
      }
    }
    const chosenPrediction = predictContact(
      this,
      side * chosen,
      this.isServe ? 2 - this.serveStage : this.bounces === 1 ? 0 : 1,
      this.isServe ? 2 - this.serveStage : this.bounces === 1 ? 0 : 1,
    );
    if (!chosenPrediction) return side * chosen;
    this.strikePlane = side * chosen;
    this.contactOpportunityAt = this.time + chosenPrediction.after;
    this.playerContactPoint = { ...chosenPrediction.position };
    return this.strikePlane;
  }
  /** Shared target for automatic footwork and paddle timing. Hold it through late contact. */
  plannedPlayerContact(side: Side = 0): V3 | null {
    if (
      this.phase !== "rally" ||
      this.lastHitter === side ||
      this.velocity.z * sign(side) <= 0
    )
      return null;
    this.returnPlane();
    return this.playerContactPoint ? { ...this.playerContactPoint } : null;
  }
  private canReach(side: Side, player: PlayerFrame) {
    return reachSolution(
      this.position,
      side === 0 ? player : { x: this.aiX, z: this.aiZ },
      side,
    ).reachable;
  }
  recoveryRemaining(side: Side) {
    return Math.max(0, this.readyAt[side] - this.time);
  }
  recoveryTarget(side: Side, player: PlayerFrame) {
    const facing = side === 0 ? 1 : -1,
      body = side === 0 ? player : { x: this.aiX, z: this.aiZ };
    const last = this.lastAssessment[side];
    const nextDepth =
      FOOTWORK_CONFIG.readyDepth +
      (last?.selected === "lob" ? 0.32 : last?.selected === "drop" ? -0.15 : 0);
    return {
      x: clamp((this.predictedLanding?.x ?? 0) * 0.28, -0.55, 0.55),
      z:
        facing *
        clamp(
          nextDepth +
            Math.max(0, Math.abs(body.z) - 3.1) *
              FOOTWORK_CONFIG.recoveryDepthInfluence,
          2.35,
          3.5,
        ),
    };
  }
  assessment(
    side: Side,
    player: PlayerFrame,
    shot?: Stroke,
    actual = false,
  ): ContactAssessment {
    const selected =
      shot?.recipe ??
      (side === 0 || this.farHuman ? player.selected : this.aiStroke?.recipe) ??
      "topspin";
    const required = this.isServe
      ? 2 - this.serveStage
      : this.bounces === 1
        ? 0
        : 1;
    const forecast = !actual
      ? predictContact(this, this.returnPlane(), required, required)
      : null;
    const body =
      side === 0
        ? {
            x: player.x,
            z: player.z,
            vx: player.vx ?? this.playerVelocity.x,
            vz: player.vz ?? this.playerVelocity.z,
            recovery: this.recoveryRemaining(0),
          }
        : {
            x: this.aiX,
            z: this.aiZ,
            vx: this.farHuman?.vx ?? this.aiMotor.velocity.x,
            vz: this.farHuman?.vz ?? this.aiMotor.velocity.z,
            recovery: this.recoveryRemaining(1),
          };
    const c = evaluateContact({
      side,
      point: actual
        ? this.position
        : (forecast?.position ?? this.playerContactPoint ?? this.position),
      incoming: forecast?.velocity ?? this.velocity,
      spin: forecast?.spin ?? this.spin,
      sideSpin: forecast?.sideSpin ?? this.sideSpin,
      body,
      after: actual
        ? 0
        : Math.max(0, (this.contactOpportunityAt ?? this.time) - this.time),
      preparation: Math.max(
        0,
        (this.contactOpportunityAt ?? this.time) - this.flightStartedAt,
      ),
      selected,
      charge: shot?.charge ?? player.charge ?? 0,
      preparedFor: shot?.preparedFor ?? player.preparedFor ?? 0,
      bounce: this.actualLanding,
    });
    if (shot?.releaseWindow) {
      c.goodTolerance = shot.releaseWindow.good;
      c.perfectTolerance = shot.releaseWindow.perfect;
      c.missTolerance = shot.releaseWindow.miss;
    }
    return c;
  }
  evaluateRelease(shot: Stroke, player: PlayerFrame, side: Side = 0) {
    this.returnPlane();
    const context = this.assessment(side, player, shot);
    shot.releaseWindow = {
      good: context.goodTolerance,
      perfect: context.perfectTolerance,
      miss: context.missTolerance,
    };
    shot.timingError =
      shot.releasedAt +
      (shot.startup ?? WINDUP) -
      (this.contactOpportunityAt ?? Infinity);
    return { context, error: shot.timingError };
  }
  private aiShot(
    serve = false,
    player: PlayerFrame = {
      x: 0,
      z: PLAYER.startZ,
      yaw: 0,
      pitch: -0.42,
      stroke: null,
    },
  ): Stroke {
    const cfg =
        this.practice && this.difficulty === "beginner"
          ? { ...CPU_CONFIG.beginner, ...CPU_TRAINING_CONFIG }
          : CPU_CONFIG[this.difficulty],
      c = serve ? null : this.assessment(1, player);
    const recipe: ShotRecipe =
      c && !(this.practice && this.difficulty === "beginner")
        ? chooseCPURecipe(c, this.difficulty, player.z, this.aiZ, this.random())
        : "topspin";
    const tuning = SHOT_TUNING[recipe],
      charge = serve
        ? 0.15
        : recipe === "smash"
          ? 0.85
          : recipe === "block"
            ? 0.05
            : clamp(cfg.charge + (this.random() - 0.5) * 0.16, 0.12, 0.7);
    const target = clamp(
      (this.random() < cfg.centerPreference
        ? (this.random() - 0.5) * 0.3
        : (player.x > 0 ? -1 : 1) *
          (0.38 + this.random() * 0.26) *
          cfg.placement) -
        (player.vx ?? 0) * 0.06,
      -0.65,
      0.65,
    );
    const depth = recipe === "drop" ? 0.32 : 0.75 + this.random() * 0.45;
    return {
      id: Math.round(this.time * 240) + 50000,
      releasedAt: this.time - tuning.startup,
      power: serve
        ? 0.46
        : (tuning.basePower + tuning.chargeGain * charge) * cfg.strength,
      spin:
        recipe === "topspin"
          ? "topspin"
          : recipe === "chop" || recipe === "drop"
            ? "backspin"
            : "flat",
      recipe: serve ? undefined : recipe,
      charge,
      preparedFor: c ? Math.min(0.6, c.preparation) : 0.3,
      kind: recipe === "block" ? "defensive" : "power",
      startup: tuning.startup,
      recovery: tuning.recovery,
      overcharge: 0,
      aim: {
        yaw:
          serve || (this.practice && this.difficulty === "beginner")
            ? 0
            : -Math.atan((target - this.aiX * 0.2) / 2.4),
        pitch: serve
          ? -0.23
          : recipe === "drop"
            ? -0.62
            : (depth - 0.78) / 2.35 - 0.42,
        x: this.aiX,
      },
    };
  }
  private startPracticeFeed() {
    const setup = PRACTICE_FEEDS[this.practicePattern];
    const alternating = this.practicePattern === "alternating",
      short = alternating && this.feedIndex % 2 === 1;
    const recipe: ShotRecipe = short ? "drop" : setup.recipe;
    const side = this.feedIndex % 2 ? 1 : -1,
      depth = short ? 0.3 : setup.depth,
      width = setup.width * side;
    const shot: Stroke = {
      id: 70000 + this.feedIndex++,
      releasedAt: this.time,
      power: short ? 0.23 : setup.power,
      spin:
        recipe === "chop" || recipe === "drop"
          ? "backspin"
          : recipe === "lob"
            ? "flat"
            : "topspin",
      recipe,
      spinMultiplier: setup.spin * this.feedSpinScale,
      overcharge: 0,
      aim: {
        yaw: -Math.atan(width / 2.4),
        pitch: (depth - 0.78) / 2.35 - 0.42,
        x: 0,
      },
      kind: "quick",
      startup: 0.025,
      recovery: 0.25,
    };
    const origin = {
      x: this.aiX,
      y: recipe === "lob" ? 1.4 : 1.25,
      z: this.aiZ + 0.5,
    };
    const flight = strokeFlight(origin, shot, 0);
    this.position = flight.position;
    this.velocity = flight.velocity;
    this.spin = flight.spin;
    this.sideSpin = flight.sideSpin ?? 0;
    this.phase = "rally";
    this.phaseTime = 0;
    this.lastHitter = 1;
    this.isServe = false;
    this.serveStage = 2;
    this.bounces = 0;
    this.flightAge = 0;
    this.flightStartedAt = this.time;
    this.contactOpportunityAt = null;
    this.strikePlane = null;
    this.playerContactPoint = null;
    this.contact = {
      side: 1,
      position: { ...origin },
      backhand: false,
      at: this.time,
      power: shot.power,
      spin: shot.spin,
      error: 0,
      quality: 1,
      strokeType: selectStroke(shot, 0, origin.y),
    };
    this.emit("paddle", 1);
  }
  private hit(side: Side, player: PlayerFrame, command?: Stroke, error = 0) {
    const original = command ?? this.aiStroke ?? this.aiShot(false, player);
    const incoming = this.spin;
    const assessment = this.assessment(side, player, original, true);
    const shot = original.recipe
      ? resolveContactStroke(original, assessment, error)
      : { ...original };
    const quality = original.recipe
      ? evaluatedTiming(error, assessment).quality
      : timingQuality(error);
    this.lastAssessment[side] = assessment;
    this.readyAt[side] =
      this.time + (shot.recovery ?? SHOT_TUNING[assessment.selected].recovery);
    this.flightStartedAt = this.time;
    this.aiAttempted = false;
    if (command?.focusId && this.focusContacts.has(command.focusId)) return;
    if (command?.focusId) {
      this.focusContacts.add(command.focusId);
      this.focusReservation = null;
    }
    this.contact = {
      side,
      position: clone(this.position),
      backhand:
        (this.position.x - (side === 0 ? player.x : this.aiX)) *
          (side === 0 ? 1 : -1) <
        -0.1,
      strokeType: selectStroke(
        shot,
        (this.position.x - (side === 0 ? player.x : this.aiX)) *
          (side === 0 ? 1 : -1),
        this.position.y,
      ),
      paddleDistance: 0,
      assessment,
      paddleAngle: shot.paddleAngle,
      duration: shot.recovery ?? 0.32,
      focusId: shot.focusId,
      at: this.time,
      power: shot.power,
      spin: shot.spin,
      quality,
      error,
    };
    this.aiStroke = null;
    this.lastHitter = side;
    this.bounces = 0;
    this.isServe = false;
    this.serveStage = 2;
    this.touchedNet = false;
    this.rally++;
    this.bestRally = Math.max(this.bestRally, this.rally);
    this.flightAge = 0;
    this.pendingStroke = null;
    this.contactOpportunityAt = null;
    this.strikePlane = null;
    this.playerContactPoint = null;
    this.playerMistake = "";
    if (side === 0) {
      this.setFeedback(shot, error);
      const grade = this.feedback?.label;
      this.cleanRun =
        grade?.startsWith("GOOD") || grade === "PERFECT"
          ? this.cleanRun + 1
          : 0;
      this.bestCleanRun = Math.max(this.bestCleanRun, this.cleanRun);
    }
    if (side === 1 && this.farHuman) {
      const grade = evaluatedTiming(error, assessment).label;
      this.farCleanRun =
        grade === "PERFECT" || grade === "GOOD" ? this.farCleanRun + 1 : 0;
    }
    const body = side === 0 ? player : { x: this.aiX, z: this.aiZ };
    const reach = reachSolution(this.position, body, side);
    shot.positioning = Math.max(0, reach.distance - 0.5);
    shot.incomingVelocity = { ...this.velocity };
    const batSpeed = 3.4 + shot.power * 4.0;
    shot.paddleVelocity = {
      x: -Math.sin(shot.aim.yaw) * batSpeed,
      y:
        (shot.spin === "topspin"
          ? 0.35
          : shot.spin === "backspin"
            ? -0.25
            : 0.03) * batSpeed,
      z: (side === 0 ? -1 : 1) * batSpeed,
    };
    shot.paddleAngle ??=
      (shot.spin === "topspin"
        ? -0.38
        : shot.spin === "backspin"
          ? 0.48
          : -0.08) +
      error * 0.35;
    shot.incomingSpeed = Math.hypot(
      this.velocity.x,
      this.velocity.y,
      this.velocity.z,
    );
    const f = strokeFlight(
      this.position,
      shot,
      error,
      incoming,
      this.farHuman ? sign(side) : 1,
    );
    this.predictedLanding = predictLanding(f);
    this.position = f.position;
    this.velocity = f.velocity;
    this.spin = f.spin;
    this.sideSpin = f.sideSpin ?? 0;
    this.lastOutgoing = {
      velocity: { ...this.velocity },
      spin: this.spin,
      sideSpin: this.sideSpin,
    };
    this.emit("paddle", side);
  }
  private setFeedback(
    shot: Stroke,
    error: number,
    label = timingLabel(error),
    contact = true,
  ) {
    this.feedback = {
      at: this.time,
      label: shot.assessment
        ? evaluatedTiming(error, shot.assessment).label
        : label,
      error,
      quality: shot.assessment
        ? evaluatedTiming(error, shot.assessment).quality
        : timingQuality(error),
      position: { ...this.position },
      context: shot.assessment,
      variation: shot.variation,
      reason: shot.assessment?.reasons.join(" · "),
      power: shot.power,
      spin: shot.spin,
      contact,
    };
  }
  private whiff(shot: Stroke, error: number, label: string) {
    if (this.swingSide === 0) this.cleanRun = 0;
    else this.farCleanRun = 0;
    this.setFeedback(shot, error, label, false);
    this.playerMistake = label;
    this.pendingStroke = null;
    this.emit("whiff", this.swingSide, label);
  }
  focusEligibility(player: PlayerFrame, shot: Stroke) {
    const valid =
      this.phase === "rally" && this.lastHitter === 1 && this.velocity.z > 0;
    const context = this.assessment(0, player, shot);
    return {
      reachable: valid && context.canPrepare,
      error:
        shot.timingError ??
        shot.releasedAt +
          (shot.startup ?? WINDUP) -
          (this.contactOpportunityAt ?? Infinity),
      position: context.point,
      context,
    };
  }
  earlyFocusEligibility(player: PlayerFrame) {
    if (
      this.phase !== "rally" ||
      this.lastHitter !== 1 ||
      this.contact?.side !== 1 ||
      this.time - this.contact.at > FOCUS_CONFIG.opponentShotWindow ||
      this.focusReservation
    )
      return false;
    const point = this.plannedPlayerContact();
    if (
      !point ||
      this.contactOpportunityAt === null ||
      this.contactOpportunityAt <= this.time
    )
      return false;
    if (reachSolution(point, player, 0).reachable) return true;
    const motor = new FootworkMotor();
    let body = { x: player.x, z: player.z };
    const target = {
      x: clamp(point.x - 0.06, -1.8, 1.8),
      z: Math.max(1.6, point.z + FOOTWORK_CONFIG.contactLead),
    };
    const duration =
      this.contactOpportunityAt - this.time - FOOTWORK_CONFIG.reactionTime;
    for (let t = 0; t < duration; t += STEP)
      body = motor.step(body, target, Math.min(STEP, duration - t), 0);
    return reachSolution(point, body, 0).reachable;
  }
  reserveEarlyFocus(activationId: number, player: PlayerFrame) {
    if (
      !this.earlyFocusEligibility(player) ||
      this.focusContacts.has(activationId)
    )
      return false;
    this.focusReservation = {
      activationId,
      rallyId: this.rallyId,
      plane: this.returnPlane(),
      committed: false,
      early: true,
    };
    this.pendingStroke = null;
    return true;
  }
  reserveFocus(activationId: number, player: PlayerFrame, shot: Stroke) {
    if (
      this.focusReservation ||
      this.focusContacts.has(activationId) ||
      !this.focusEligibility(player, shot).reachable
    )
      return false;
    const plane = Math.max(this.returnPlane(), this.position.z + 0.008);
    this.focusReservation = {
      activationId,
      rallyId: this.rallyId,
      plane,
      committed: false,
    };
    this.pendingStroke = null;
    return true;
  }
  limitSimulationDt(requested: number) {
    const reservation = this.focusReservation;
    if (!reservation || reservation.committed || this.velocity.z <= 0)
      return requested;
    return Math.max(
      0,
      Math.min(
        requested,
        (reservation.plane - this.position.z) / this.velocity.z - STEP * 1.6,
      ),
    );
  }
  commitFocus(
    activationId: number,
    rallyId: number,
    shot: Stroke,
    player: PlayerFrame,
  ) {
    const reservation = this.focusReservation;
    if (
      !reservation ||
      reservation.activationId !== activationId ||
      reservation.rallyId !== rallyId ||
      reservation.committed ||
      this.focusContacts.has(activationId)
    )
      return false;
    if (!reservation.early && !this.canReach(0, player)) {
      this.focusReservation = null;
      this.whiff(shot, 0, "OUT OF REACH");
      return false;
    }
    reservation.committed = true;
    this.pendingStroke = {
      ...shot,
      focusId: activationId,
      releasedAt: this.time,
      startup: 0,
    };
    return true;
  }
  cancelFocus() {
    this.focusReservation = null;
  }
  releaseIn(
    player: PlayerFrame,
    startup = 0.025,
    side: Side = 0,
  ): number | null {
    if (this.phase === "toss" && this.server === side)
      return 0.38 - this.phaseTime - WINDUP;
    if (
      this.phase !== "rally" ||
      this.lastHitter === side ||
      this.velocity.z * sign(side) <= 0
    )
      return null;
    if (this.isServe && this.serveStage === 0) return null;
    this.returnPlane();
    return this.contactOpportunityAt === null
      ? null
      : this.contactOpportunityAt - this.inputClock - startup;
  }
  preview(player: PlayerFrame, power: number, spin: Spin): Prediction | null {
    if (
      this.phase !== "rally" &&
      this.phase !== "ready" &&
      this.phase !== "toss"
    )
      return null;
    const target = aimTarget(
      { x: player.x, y: 1.2, z: player.z },
      { yaw: player.yaw, pitch: player.pitch, x: player.x },
    );
    return { x: target.x, z: target.z, net: false, legal: true };
  }

  private award(winner: Side, reason: string) {
    if (this.phase !== "rally" && this.phase !== "toss") return;
    this.pendingStroke = null;
    this.score[winner]++;
    this.winner = winner;
    this.focusReservation = null;
    this.pointText = reason;
    this.phase = "point";
    this.phaseTime = 0;
    this.velocity = { x: 0, y: 0, z: 0 };
    this.emit("point", winner, reason);
    const loser = other(winner);
    if (
      !this.practice &&
      this.score[winner] >= 11 &&
      this.score[winner] - this.score[loser] >= 2
    ) {
      this.games[winner]++;
      this.phase = this.games[winner] === 2 ? "match" : "game";
      this.emit(this.phase, winner, reason);
      return;
    }
    const total = this.score[0] + this.score[1];
    this.server = ((this.startingServer +
      (total >= 20 ? total - 20 : Math.floor(total / 2))) %
      2) as Side;
  }
  /** World-space predicted contact point used by the articulated paddle animation. */
  playerTarget(player: PlayerFrame): V3 | null {
    if (this.contact?.side === 0 && this.time - this.contact.at < 0.48)
      return this.contact.position;
    if (
      this.phase !== "rally" ||
      this.lastHitter !== 1 ||
      this.bounces !== 1 ||
      this.velocity.z <= 0
    )
      return null;
    return (
      predictContact(
        this,
        this.returnPlane(),
        this.isServe ? 2 - this.serveStage : this.bounces === 1 ? 0 : 1,
        this.isServe ? 2 - this.serveStage : this.bounces === 1 ? 0 : 1,
      )?.position ?? null
    );
  }

  aiPaddleTarget(): V3 | null {
    if (this.contact?.side === 1 && this.time - this.contact.at < 0.48)
      return this.contact.position;
    if (
      this.phase !== "rally" ||
      this.lastHitter !== 0 ||
      this.bounces !== 1 ||
      this.velocity.z >= 0
    )
      return null;
    const prediction = predictContact(this, this.returnPlane());
    return prediction && prediction.after < 0.3 ? prediction.position : null;
  }
}
