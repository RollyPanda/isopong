import { shotSource } from "../game/stroke.ts";
import { defaultBindings, type Bindings } from "./bindings.ts";
import { SHOT_KEYS } from "../game/balance.ts";
import type { ShotRecipe } from "../game/balance.ts";
import type { Spin, StrokeSource } from "../game/stroke.ts";
export class Input {
  readonly keys = new Set<string>();
  readonly buttons = new Set<number>();
  locked = false;
  active = false;
  onLook = (_x: number, _y: number) => {};
  onAim = (_x: number, _y: number) => {};
  onLock = (_active: boolean) => {};
  onCharge = (_source: StrokeSource, _at?: number) => {};
  onRelease = (_source: StrokeSource, _at?: number) => {};
  onShot = (_recipe: ShotRecipe) => {};
  onFocus = () => {};
  onSpin = (_spin: Spin) => {};
  onReset = () => {};
  onNewMatch = () => {};
  onMute = () => {};
  onFps = () => {};
  onPractice = () => {};
  onDebug = () => {};
  onHelp = () => {};
  onFallback = () => {};
  readonly canvas: HTMLCanvasElement;
  readonly bindings: Bindings;
  constructor(canvas: HTMLCanvasElement, bindings: Bindings = defaultBindings) {
    this.bindings = bindings;
    this.canvas = canvas;
    document.addEventListener("pointerlockchange", () => {
      this.locked = document.pointerLockElement === canvas;
      this.active = this.locked;
      this.keys.clear();
      this.buttons.clear();
      this.onLock(this.active);
    });
    document.addEventListener("pointerlockerror", () => this.enableFallback());
    document.addEventListener("mousemove", (e) => {
      if (this.locked) this.onLook(e.movementX, e.movementY);
      else if (this.active && e.target === canvas) {
        const rect = canvas.getBoundingClientRect();
        this.onAim(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          ((e.clientY - rect.top) / rect.height) * 2 - 1,
        );
      }
    });
    document.addEventListener("keydown", (e) => {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        (e.target as HTMLElement)?.matches(
          "input,button,select,textarea,[contenteditable=true]",
        )
      )
        return;
      if (e.code === "Escape" && this.active) {
        if (!this.locked) this.pause();
        return;
      }
      const action = Object.entries(this.bindings).find(
        ([, code]) => code === e.code,
      )?.[0];
      if (!action) return;
      if (this.active) {
        e.preventDefault();
        this.keys.add(e.code);
      }
      if (e.repeat) return;
      switch (action) {
        case "debug":
          e.preventDefault();
          this.onDebug();
          return;
        case "practice":
          this.onPractice();
          return;
        case "fps":
          this.onFps();
          return;
        case "settings":
          this.onHelp();
          return;
        case "mute":
          this.onMute();
          return;
      }
      if (!this.active) return;
      if (action === "focus") this.onFocus();
      if (action === "newMatch") this.onNewMatch();
      if (action === "reset") this.onReset();
      const recipe = Object.values(SHOT_KEYS).find(
        (recipe) => recipe === action,
      );
      if (recipe) this.onCharge(shotSource(recipe), e.timeStamp);
    });
    document.addEventListener("keyup", (e) => {
      if (!this.keys.delete(e.code) || !this.active) return;
      const recipe = Object.values(SHOT_KEYS).find(
        (recipe) => this.bindings[recipe] === e.code,
      );
      if (recipe) this.onRelease(shotSource(recipe), e.timeStamp);
    });
    addEventListener("blur", () => {
      this.keys.clear();
      if (this.locked) document.exitPointerLock();
      else if (this.active) this.pause();
    });
    canvas.addEventListener("mousedown", (e) => {
      if (!this.active || ![0, 2].includes(e.button)) return;
      this.buttons.add(e.button);
      this.onCharge(e.button === 2 ? "right" : "mouse", e.timeStamp);
    });
    document.addEventListener("mouseup", (e) => {
      this.buttons.delete(e.button);
      if (this.active && [0, 2].includes(e.button))
        this.onRelease(e.button === 2 ? "right" : "mouse", e.timeStamp);
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  pause() {
    this.active = false;
    this.keys.clear();
    this.buttons.clear();
    this.onLock(false);
  }
  private enableFallback() {
    if (this.active) return;
    this.active = true;
    this.locked = false;
    this.onLock(true);
    this.onFallback();
  }
  async lock() {
    try {
      await this.canvas.requestPointerLock();
    } catch {
      this.enableFallback();
    }
  }
}
