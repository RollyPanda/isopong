import { SHOT_KEYS } from "../game/balance.ts";

export const bindingGroups = {
  "Movement & spin": [
    ["spinTop", "Forward / topspin", "KeyW"],
    ["spinBack", "Back / backspin", "KeyS"],
    ["spinLeft", "Left / leftspin", "KeyA"],
    ["spinRight", "Right / rightspin", "KeyD"],
  ],
  Shots: Object.entries(SHOT_KEYS).map(
    ([code, recipe]) =>
      [
        recipe,
        recipe === "topspin"
          ? "Serve / topspin"
          : recipe[0].toUpperCase() + recipe.slice(1),
        code,
      ] as const,
  ),
  Aim: [
    ["aimUp", "Aim deeper", "ArrowUp"],
    ["aimDown", "Aim shorter", "ArrowDown"],
    ["aimLeft", "Aim left", "ArrowLeft"],
    ["aimRight", "Aim right", "ArrowRight"],
  ],
  Footwork: [["sprint", "Sprint", "ShiftLeft"]],
  Game: [
    ["focus", "Focus", "KeyZ"],
    ["practice", "Switch practice", "KeyP"],
    ["newMatch", "New match", "KeyN"],
    ["reset", "Reset view", "KeyR"],
    ["settings", "Settings", "KeyH"],
    ["mute", "Toggle sound", "KeyU"],
    ["fps", "Show FPS", "KeyF"],
    ["debug", "Diagnostics", "F3"],
  ],
} as const;
export const bindingRows = Object.values(bindingGroups).flat();
export type Action = (typeof bindingRows)[number][0];
export type Bindings = Record<Action, string>;
export const defaultBindings = Object.fromEntries(
  bindingRows.map(([id, , code]) => [id, code]),
) as Bindings;
export const bindingStorageKey = "rally.keybinds.v1";
export function bindable(code: string) {
  return /^(Key[A-Z]|Digit[0-9]|Numpad([0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter)|Arrow(Up|Down|Left|Right)|(Shift|Control|Alt)(Left|Right)|Space|F([1-9]|1[0-9]|2[0-4])|Enter|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|NumLock|ScrollLock|Pause|IntlBackslash|IntlRo|IntlYen|Bracket(Left|Right)|Comma|Period|Slash|Semicolon|Quote|Minus|Equal|Backslash|Backquote)$/.test(
    code,
  );
}
export function loadBindings(): Bindings {
  try {
    const saved = JSON.parse(localStorage.getItem(bindingStorageKey) || "{}");
    const result = { ...defaultBindings };
    for (const [action] of bindingRows)
      if (bindable(saved[action])) result[action] = saved[action];
    if (new Set(Object.values(result)).size === bindingRows.length)
      return result;
  } catch {
    /* Storage may be unavailable in a private session. */
  }
  return { ...defaultBindings };
}
export function keyName(code: string) {
  const names: Record<string, string> = {
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
    ControlLeft: "L Ctrl",
    ControlRight: "R Ctrl",
    AltLeft: "L Alt",
    AltRight: "R Alt",
    ShiftLeft: "L Shift",
    ShiftRight: "R Shift",
    BracketLeft: "[",
    BracketRight: "]",
    Comma: ",",
    Period: ".",
    Slash: "/",
    Semicolon: ";",
    Quote: "'",
    Minus: "−",
    Equal: "=",
    Backslash: "\\",
    Backquote: "`",
  };
  return (
    names[code] ?? code.replace(/^(Key|Digit)/, "").replace("Numpad", "Num ")
  );
}
