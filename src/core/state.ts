import { VIEW } from "./config";
import { TARGET_TIMING_CONFIG } from "../ui/target-timing-model";
import type { TimingUIStyle } from "../ui/target-timing-model";
import type { TimingIndicatorMode } from "../ui/timing-indicator";
export interface GameState {
  view: "court" | "firstPerson";
  timingUIStyle: TimingUIStyle;
  curvedMeterPlacement: "direct" | "side";
  idleReticleStyle: "crosshair" | "dot" | "diamond" | "ring";
  reticleOpacity: number;
  reticleOffsetX: number;
  reticleOffsetY: number;
  timingIndicatorMode: TimingIndicatorMode;
  timingIndicatorSize: number;
  movementMode: "automatic" | "assisted" | "manual";
  mode: "preview" | "active" | "paused";
  score: [number, number];
  elapsed: number;
  fov: number;
  sensitivity: number;
  showFps: boolean;
  quality: "high" | "balanced";
  reducedMotion: boolean;
  cameraAssist: boolean;
  showTarget: boolean;
  practice: boolean;
  pace: number;
  slowMotion: boolean;
  showBounce: boolean;
  showTrajectory: boolean;
  debug: boolean;
}
export const state: GameState = {
  mode: "preview",
  view: "firstPerson",
  timingUIStyle: "integrated",
  curvedMeterPlacement: "side",
  idleReticleStyle: "crosshair",
  reticleOpacity: TARGET_TIMING_CONFIG.opacity,
  reticleOffsetX: TARGET_TIMING_CONFIG.offsetX,
  reticleOffsetY: TARGET_TIMING_CONFIG.offsetY,
  timingIndicatorMode: "ball",
  timingIndicatorSize: 1,
  movementMode: "assisted",
  cameraAssist: true,
  showTarget: true,
  practice: false,
  pace: 1,
  slowMotion: false,
  showBounce: true,
  showTrajectory: false,
  debug: false,
  score: [0, 0],
  elapsed: 0,
  fov: VIEW.defaultFov,
  sensitivity: 0.0017,
  showFps: false,
  quality: "high",
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
};
