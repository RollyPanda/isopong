import { defaultBindings, type Bindings } from "./bindings.ts";
export function keyboardAim(
  yaw: number,
  pitch: number,
  keys: ReadonlySet<string>,
  dt: number,
  bindings: Bindings = defaultBindings,
) {
  const horizontal =
    Number(keys.has(bindings.aimLeft)) - Number(keys.has(bindings.aimRight));
  const vertical = Number(keys.has(bindings.aimUp)) - Number(keys.has(bindings.aimDown));
  return {
    yaw: horizontal
      ? Math.max(-0.42, Math.min(0.42, yaw + horizontal * 0.48 * dt))
      : yaw,
    pitch: vertical
      ? Math.max(-0.64, Math.min(-0.21, pitch + vertical * 0.34 * dt))
      : pitch,
  };
}
