import {
  bindingGroups,
  bindingRows,
  bindingStorageKey,
  bindable,
  defaultBindings,
  keyName,
  type Action,
  type Bindings,
} from "../player/bindings.ts";

export function createKeybindMenu(
  root: HTMLElement,
  bindings: Bindings,
  changed: () => void,
) {
  const help = document.createElement("p");
  help.className = "bind-help";
  help.textContent =
    "Select a key, then press its replacement. Occupied keys swap assignments. Esc cancels.";
  const status = document.createElement("p");
  status.className = "bind-status";
  status.setAttribute("role", "status");
  root.append(help, status);
  let capture: { action: Action; button: HTMLButtonElement } | null = null;
  function cancel() {
    if (capture) {
      capture.button.textContent = keyName(bindings[capture.action]);
      capture.button.classList.remove("listening");
      capture = null;
    }
    status.textContent = "";
  }
  let capturedCode = "";
  root.addEventListener("keyup", (e) => {
    if (e.code === capturedCode) {
      e.preventDefault();
      e.stopPropagation();
      capturedCode = "";
    }
  });
  const buttons = new Map<Action, HTMLButtonElement>();
  for (const [section, rows] of Object.entries(bindingGroups)) {
    const group = document.createElement("details");
    group.className = "bind-group";
    group.open = section === "Movement & spin" || section === "Shots";
    const heading = document.createElement("summary");
    heading.textContent = section;
    group.append(heading);
    if (section === "Movement & spin") {
      const note = document.createElement("p");
      note.textContent =
        "Directions control both movement and spin. Forward + left adds top-left spin at release. Opposite directions cancel.";
      group.append(note);
    }
    for (const [action, label] of rows) {
      const row = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = label;
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", "Rebind " + label);
      button.textContent = keyName(bindings[action]);
      button.onclick = () => {
        cancel();
        capture = { action, button };
        button.textContent = "Press a key";
        button.classList.add("listening");
        status.textContent = "Listening for " + label.toLowerCase() + ".";
      };
      button.onblur = () => {
        if (capture?.button === button) cancel();
      };
      buttons.set(action, button);
      row.append(name, button);
      group.append(row);
    }
    root.append(group);
  }
  function save() {
    try {
      localStorage.setItem(bindingStorageKey, JSON.stringify(bindings));
    } catch {
      /* Session only. */
    }
    changed();
  }
  root.addEventListener("keydown", (e) => {
    if (!capture) return;
    e.preventDefault();
    e.stopPropagation();
    capturedCode = e.code;
    if (e.repeat) return;
    if (e.code === "Escape") {
      cancel();
      return;
    }
    if (!bindable(e.code) || e.metaKey) {
      status.textContent =
        "Choose a keyboard key. Escape cancels and the system Meta key is reserved. Browser shortcuts may take precedence.";
      return;
    }
    const conflict = bindingRows.find(
      ([id]) => id !== capture!.action && bindings[id] === e.code,
    );
    const previous = bindings[capture.action];
    if (conflict) {
      bindings[conflict[0]] = previous;
      buttons.get(conflict[0])!.textContent = keyName(previous);
    }
    const label = bindingRows.find(([id]) => id === capture!.action)![1];
    bindings[capture.action] = e.code;
    cancel();
    save();
    status.textContent =
      label +
      " is now " +
      keyName(e.code) +
      (conflict
        ? ". " + conflict[1] + " moved to " + keyName(previous) + "."
        : ".");
  });
  const reset = document.createElement("button");
  reset.className = "reset-button";
  reset.textContent = "Restore default keybinds";
  reset.onclick = () => {
    cancel();
    Object.assign(bindings, defaultBindings);
    for (const [action, button] of buttons)
      button.textContent = keyName(bindings[action]);
    save();
    status.textContent = "Default keybinds restored.";
  };
  root.append(reset);
  return cancel;
}

const settingsStorageKey = "rally.settings.v1";
export function restoreSettings(panel: HTMLElement) {
  const fields = panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
    "select[id]:not([data-dev]), input[id]:not([data-dev])",
  );
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(localStorage.getItem(settingsStorageKey) || "{}") || {};
  } catch {
    /* Defaults. */
  }
  for (const field of fields) {
    const value = saved[field.id];
    if (value === undefined) continue;
    if (field instanceof HTMLSelectElement) {
      if (
        !Array.from(field.options).some(
          (option) => !option.disabled && option.value === value,
        )
      )
        continue;
      field.value = String(value);
    } else if (field.type === "checkbox" && typeof value === "boolean")
      field.checked = value;
    else if (
      field.type === "range" &&
      typeof value === "string" &&
      Number.isFinite(Number(value))
    )
      field.value = value;
    else continue;
    field.dispatchEvent(new Event(field.type === "range" ? "input" : "change"));
  }
  function save() {
    const values = Object.fromEntries(
      Array.from(fields, (field) => [
        field.id,
        field instanceof HTMLInputElement && field.type === "checkbox"
          ? field.checked
          : field.value,
      ]),
    );
    try {
      localStorage.setItem(settingsStorageKey, JSON.stringify(values));
    } catch {
      /* Session only. */
    }
  }
  panel.addEventListener("change", save);
  return save;
}
