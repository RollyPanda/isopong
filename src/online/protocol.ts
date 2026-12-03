import type { MatchEvent, Phase, Side } from "../game/match.ts";
import type { ShotRecipe } from "../game/balance.ts";
import type { V3 } from "../game/ball-physics.ts";
export const VERSION = 3;
export const INPUT_LEAD = 0.105;
export const FORECAST_HZ = 60;
export const recipes = [
  "topspin",
  "smash",
  "chop",
  "drop",
  "block",
  "lob",
] as const;
export type Action = "move" | "press" | "release" | "clear";
export interface Command {
  type: "input";
  match: string;
  rally: number;
  seq: number;
  at: number;
  action: Action;
  recipe: ShotRecipe;
  dx: number;
  dz: number;
  yaw: number;
  pitch: number;
}
export function commandValid(x: Command) {
  return (
    x &&
    ["move", "press", "release", "clear"].includes(x.action) &&
    recipes.includes(x.recipe) &&
    Number.isSafeInteger(x.seq) &&
    x.seq >= 0 &&
    Number.isInteger(x.rally) &&
    typeof x.match === "string" &&
    Number.isFinite(x.at) &&
    [-1, 0, 1].includes(x.dx) &&
    [-1, 0, 1].includes(x.dz) &&
    Number.isFinite(x.yaw) &&
    Math.abs(x.yaw) <= 0.33 &&
    Number.isFinite(x.pitch) &&
    x.pitch >= -0.65 &&
    x.pitch <= -0.17
  );
}
export interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
  recipe: ShotRecipe;
  charge: number;
}
export interface Snapshot {
  type: "frame";
  match: string;
  at: number;
  time: number;
  rally: number;
  phase: Phase;
  score: [number, number];
  games: [number, number];
  server: Side;
  winner: Side | null;
  count: number;
  bodies: Body[];
  ball: V3;
  spin: number;
  sideSpin: number;
  future: V3[];
  contactAt: number | null;
  timing: { good: number; reachable: boolean };
  lastHitter: Side;
  reason: string;
  events: (MatchEvent & { id: number; at: number })[];
}
export type RoomStatus = "waiting" | "playing" | "paused" | "finished";
export interface RoomState {
  type: "room";
  status: RoomStatus;
  public?: boolean;
  connected: boolean[];
  ready: boolean[];
  match: string;
  deadline: number | null;
  winner: Side | null;
  reason: string;
}
