import { devDefaults, devSettings } from "../game/dev-settings";
export function createDevControls(parent: HTMLElement, restart: () => void) {
  const tab = document.createElement("button");
  tab.id = "tab-dev";
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", "settings-dev");
  tab.setAttribute("aria-selected", "false");
  tab.tabIndex = -1;
  tab.textContent = "Developer";
  parent.querySelector(".settings-tabs")!.append(tab);
  const panel = document.createElement("section");
  panel.id = "settings-dev";
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", "tab-dev");
  panel.hidden = true;
  panel.innerHTML =
    '<p>Session-only testing controls. Changes restart the current match or practice feed so forecasts and pending shots use the same rules.</p><label class="check"><input data-dev id="dev-enabled" type="checkbox"> Enable developer overrides</label><div id="dev-values"></div><button class="reset-button" id="dev-reset">Restore developer defaults</button>';
  const values = panel.querySelector("#dev-values")!;
  const inputs: HTMLInputElement[] = [];
  for (const [key, label, min, max, step] of [
    ["timingScale", "Shot timing window", 0.25, 4, 0.05],
    ["speed", "Simulation speed", 0.1, 2, 0.05],
    ["spinScale", "Spin curvature strength", 0, 3, 0.1],
    ["dragScale", "Air resistance", 0, 3, 0.1],
  ] as const) {
    const row = document.createElement("label"),
      output = document.createElement("output");
    row.htmlFor = "dev-" + key;
    row.textContent = label;
    const input = document.createElement("input");
    input.id = row.htmlFor;
    input.type = "range";
    input.dataset.dev = "";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    const sync = () => {
      input.value = String(devSettings[key]);
      output.textContent = devSettings[key].toFixed(2) + "×";
    };
    input.oninput = () => {
      output.textContent = Number(input.value).toFixed(2) + "×";
    };
    input.onchange = () => {
      devSettings[key] = Number(input.value);
      restart();
    };
    row.append(output);
    values.append(row, input);
    inputs.push(input);
    sync();
  }
  const enabled = panel.querySelector<HTMLInputElement>("#dev-enabled")!;
  const syncEnabled = () => {
    for (const input of inputs) input.disabled = !devSettings.enabled;
  };
  enabled.onchange = () => {
    devSettings.enabled = enabled.checked;
    syncEnabled();
    restart();
  };
  panel.querySelector<HTMLButtonElement>("#dev-reset")!.onclick = () => {
    Object.assign(devSettings, devDefaults);
    enabled.checked = false;
    for (const input of inputs) {
      const key = input.id.slice(4) as Exclude<
        keyof typeof devSettings,
        "enabled"
      >;
      input.value = String(devSettings[key]);
      input.previousElementSibling!.querySelector("output")!.textContent =
        devSettings[key].toFixed(2) + "×";
    }
    syncEnabled();
    restart();
  };
  syncEnabled();
  parent.querySelector(".settings-body")!.append(panel);
}
