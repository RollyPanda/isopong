import { keyName, type Bindings } from "../player/bindings";
import { spinActions, type SpinInput } from "../game/directional-spin";
import type { Spin } from "../game/stroke";

export class SpinIndicator {
  readonly root = document.createElement("div");
  private readonly keys = document.createElement("span");
  private readonly label = document.createElement("span");
  private readonly pip = document.createElement("i");
  private previous = "";

  constructor(parent: HTMLElement) {
    this.root.className = "spin-indicator";
    const ring = document.createElement("span"),
      tag = document.createElement("span");
    ring.className = "spin-ring";
    ring.append(this.pip);
    tag.className = "spin-tag";
    this.keys.className = "spin-keys";
    tag.append(this.keys, this.label);
    this.root.append(ring, tag);
    parent.append(this.root);
  }
  update(
    input: SpinInput,
    bindings: Bindings,
    baseline: Spin,
    x: number,
    y: number,
    gap: number,
    visible: boolean,
  ) {
    this.root.hidden = !visible;
    if (!visible) return;
    this.root.style.left = x + "px";
    this.root.style.top = y + "px";
    this.root.style.setProperty("--spin-gap", gap + "px");
    this.root.classList.toggle("tag-right", x < gap + 170);
    this.root.classList.toggle("has-spin", !!input.pressed.length);
    const names = input.pressed.map((action) => keyName(bindings[action]));
    const label = names.length
      ? input.label
      : baseline[0].toUpperCase() + baseline.slice(1);
    const stamp = names.join("+") + label;
    if (stamp === this.previous) return;
    this.previous = stamp;
    this.keys.replaceChildren(
      ...names.map((name) => {
        const key = document.createElement("kbd");
        key.textContent = name;
        return key;
      }),
    );
    this.keys.hidden = !names.length;
    this.label.textContent = label;
    this.pip.style.transform = `translate(${input.horizontal * 6}px,${-input.vertical * 6}px)`;
    this.root.setAttribute(
      "aria-label",
      names.length ? names.join(" + ") + ", " + label : "Stroke spin: " + label,
    );
    this.root.title =
      spinActions.map((action) => keyName(bindings[action])).join(" / ") +
      " adjusts spin";
  }
}
