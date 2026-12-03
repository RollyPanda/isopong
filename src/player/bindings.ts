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
    ["mute", "Toggle sound", "KeyM"],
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
export const bindingStorageKey = "rally.keybinds.v2";
const legacyStorageKey = "rally.keybinds.v1";
export function bindable(code: string) {
  return /^(Key[A-Z]|Digit[0-9]|Numpad([0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter)|Arrow(Up|Down|Left|Right)|(Shift|Control|Alt)(Left|Right)|Space|F([1-9]|1[0-9]|2[0-4])|Enter|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|NumLock|ScrollLock|Pause|IntlBackslash|IntlRo|IntlYen|Bracket(Left|Right)|Comma|Period|Slash|Semicolon|Quote|Minus|Equal|Backslash|Backquote)$/.test(
    code,
  );
}
/** Migrate stock IJKLM/U while retaining deliberate custom assignments. */
export function normalizeBindings(saved: unknown, legacy = false): Bindings {
  const result = { ...defaultBindings };
  if (!saved || typeof saved !== "object" || Array.isArray(saved))
    return result;
  const values = saved as Record<string, unknown>;
  const old = {
    ...defaultBindings,
    smash: "KeyI",
    chop: "KeyJ",
    drop: "KeyK",
    block: "KeyL",
    lob: "KeyM",
    mute: "KeyU",
  };
  // Some browsers saved the former stock profile under the newer storage key.
  // Recognize that complete profile by its shot assignments, not its key version.
  const oldShots = [
    "topspin",
    "smash",
    "chop",
    "drop",
    "block",
    "lob",
  ] as const;
  const oldProfile = oldShots.every((action) => values[action] === old[action]);
  const baseline = legacy || oldProfile ? old : defaultBindings;
  const used = new Set<string>();
  const pending: Action[] = [];
  // Reserve custom overrides before assigning defaults, so a migration cannot
  // silently discard a custom key that now overlaps a restored stock binding.
  for (const [action] of bindingRows) {
    const value = values[action];
    if (
      typeof value === "string" &&
      bindable(value) &&
      value !== baseline[action] &&
      !used.has(value)
    ) {
      result[action] = value;
      used.add(value);
    } else pending.push(action);
  }
  for (const action of pending) {
    const code = [
      defaultBindings[action],
      ...Object.values(defaultBindings),
      ...Array.from(
        { length: 26 },
        (_, i) => "Key" + String.fromCharCode(65 + i),
      ),
      ...Array.from({ length: 24 }, (_, i) => "F" + (i + 1)),
    ].find((key) => !used.has(key))!;
    result[action] = code;
    used.add(code);
  }
  return result;
}
export function loadBindings(): Bindings {
  try {
    const current = localStorage.getItem(bindingStorageKey);
    return normalizeBindings(
      JSON.parse(current ?? localStorage.getItem(legacyStorageKey) ?? "{}"),
      current === null,
    );
  } catch {
    return { ...defaultBindings };
  }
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
