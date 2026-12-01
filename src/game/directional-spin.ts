import type { Bindings } from "../player/bindings.ts";
import type { Spin, Stroke } from "./stroke.ts";

export const spinActions = [
  "spinTop",
  "spinLeft",
  "spinBack",
  "spinRight",
] as const;
export function readSpin(keys: ReadonlySet<string>, bindings: Bindings) {
  const pressed = spinActions.filter((action) => keys.has(bindings[action]));
  const vertical =
    Number(pressed.includes("spinTop")) - Number(pressed.includes("spinBack"));
  const horizontal =
    Number(pressed.includes("spinRight")) -
    Number(pressed.includes("spinLeft"));
  const spin: Spin =
    vertical > 0 ? "topspin" : vertical < 0 ? "backspin" : "flat";
  const side = horizontal < 0 ? "left" : horizontal > 0 ? "right" : "";
  const label =
    side && vertical
      ? (vertical > 0 ? "Top" : "Back") + "-" + side + " spin"
      : side
        ? side === "left"
          ? "Leftspin"
          : "Rightspin"
        : vertical > 0
          ? "Topspin"
          : vertical < 0
            ? "Backspin"
            : "Flat";
  return { pressed, vertical, horizontal, spin, label };
}
export type SpinInput = ReturnType<typeof readSpin>;
export function applySpin<T extends Stroke>(shot: T, input: SpinInput): T {
  if (input.pressed.length) {
    shot.directionalSpin = true;
    shot.spin = input.spin;
    // Player shots travel toward negative Z. Positive axial spin bends them left.
    shot.sideSpin = -input.horizontal * (0.55 + shot.power * 0.45);
  }
  return shot;
}
