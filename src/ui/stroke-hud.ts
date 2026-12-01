import type { ContactAssessment } from "../game/contact-evaluation";
import { readableApproachRadius } from "./timing-indicator";
import type { Match, PlayerFrame } from "../game/match";
import type { ShotRecipe } from "../game/balance";
import { SHOT_KEYS, CONTACT_CONFIG } from "../game/balance";
import type { StrokeControl } from "../game/stroke";
import { approachRadius } from "../game/timing";
const paths: Record<ShotRecipe, string> = {
  topspin: "M3 21Q16 28 25 10Q31 1 42 13M36 10l6 3-1-7",
  smash: "M4 23Q16 24 29 7L43 4M36 2l7 2-4 6",
  chop: "M4 8Q24 2 41 26M34 22l7 4 1-8",
  drop: "M4 24Q17 5 27 17Q33 26 40 24M35 20l5 4-5 3",
  block: "M4 16h21M27 7v18M29 16h13M37 11l5 5-5 5",
  lob: "M3 25Q17-5 40 24M34 20l6 4 1-7",
};
export class StrokeHUD {
  readonly root = document.createElement("section");
  readonly timingDock = document.createElement("div");
  readonly feedback = document.createElement("div");
  private readonly leader = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg",
  );
  onShot = (_recipe: ShotRecipe) => {};
  onShotPress = (_recipe: ShotRecipe, _at?: number) => {};
  onShotRelease = (_recipe: ShotRecipe, _at?: number) => {};
  onShotCancel = (_recipe: ShotRecipe) => {};
  private approach: SVGCircleElement;
  private context: HTMLElement;
  private stamp = -1;
  private feedbackReal = -10;
  constructor(parent: HTMLElement) {
    this.root.className = "command-strip stroke-panel";
    this.root.setAttribute("aria-label", "Shot commands");
    const keys = Object.entries(SHOT_KEYS);
    this.root.innerHTML = `<div class="auto-move"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 5 6 2-1 7 5 5 8 2v6H5c-3 0-3-4-1-6l4-5Z"/><path d="m9 10 5 2M8 15l5 2M6 21h8"/></svg><span><b>AUTO MOVE</b><small>FOOTWORK</small></span></div><div class="shot-choice" role="group" aria-label="Six shot controls">${keys.map(([key, recipe]) => `<button data-shot="${recipe}" aria-label="${recipe}: hold ${key === "Space" ? "Space" : key.slice(3)}, release to hit" title="Hold ${key === "Space" ? "Space" : key.slice(3)} · release to hit"><kbd>${key === "Space" ? "SPACE" : key.slice(3)}</kbd><svg viewBox="0 0 46 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[recipe]}"/></svg><strong>${recipe.toUpperCase()}</strong><span class="shot-charge" aria-hidden="true"><i></i></span></button>`).join("")}</div><div class="focus-slot"></div>`;
    this.timingDock.className = "approach-hud";
    this.timingDock.setAttribute("aria-hidden", "true");
    this.timingDock.innerHTML =
      '<svg viewBox="0 0 320 320" fill="none"><circle class="hit-circle-outline" cx="160" cy="160" r="45"/><circle class="hit-circle" cx="160" cy="160" r="45"/><circle class="approach-circle-outline" cx="160" cy="160" r="135"/><circle class="approach-circle" cx="160" cy="160" r="135"/></svg><span class="contact-context"></span>';
    this.approach = this.timingDock.querySelector(".approach-circle")!;
    this.context = this.timingDock.querySelector(".contact-context")!;
    this.feedback.className = "contact-feedback";
    this.feedback.setAttribute("role", "status");
    this.feedback.setAttribute("aria-live", "polite");
    this.leader.classList.add("timing-contact-leader");
    this.leader.setAttribute("aria-hidden", "true");
    this.leader.innerHTML =
      '<line class="contact-leader-outline"/><line class="contact-leader-line"/><circle r="4"/>';
    parent.append(this.root, this.leader, this.timingDock, this.feedback);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>(
      "[data-shot]",
    )) {
      const recipe = button.dataset.shot as ShotRecipe;
      button.onpointerdown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.onShotPress(recipe, e.timeStamp);
      };
      button.onpointerup = (e) => {
        if (e.button !== 0) return;
        this.onShotRelease(recipe, e.timeStamp);
        button.blur();
      };
      button.onpointercancel = () => this.onShotCancel(recipe);
      button.onkeydown = (e) => {
        if (!["Space", "Enter"].includes(e.code)) return;
        e.preventDefault();
        if (!e.repeat) this.onShotPress(recipe, e.timeStamp);
      };
      button.onkeyup = (e) => {
        if (!["Space", "Enter"].includes(e.code)) return;
        e.preventDefault();
        this.onShotRelease(recipe, e.timeStamp);
        button.blur();
      };
      button.onclick = (e) => {
        if (e.detail === 0) this.onShot(recipe);
        button.blur();
      };
    }
  }
  update(
    match: Match,
    stroke: StrokeControl,
    frame: PlayerFrame,
    options: {
      focus: boolean;
      realTime: number;
      x: number;
      y: number;
      visible: boolean;
      feedbackX: number;
      feedbackY: number;
      active: boolean;
      movement: string;
      indicatorScale: number;
      indicatorMode: string;
      comparison: boolean;
      assessment: ContactAssessment | null;
      releaseCue: number | null;
      contactTarget: { x: number; y: number; visible: boolean } | null;
    },
  ) {
    const selected = stroke.charging ? stroke.recipe : stroke.selection,
      charge = stroke.chargeLevel(match.inputClock);
    this.root.classList.toggle("charging", stroke.charging);
    this.root.style.setProperty("--shot-charge", `${charge * 100}%`);
    this.timingDock.style.width =
      this.timingDock.style.height = `${320 * options.indicatorScale}px`;
    this.timingDock.dataset.mode = options.indicatorMode;
    this.timingDock.style.setProperty(
      "--hit-radius",
      `${45 * options.indicatorScale}px`,
    );
    this.root.classList.toggle("in-rally", match.phase === "rally");
    const auto = this.root.querySelector(".auto-move b")!;
    auto.textContent =
      options.movement === "manual"
        ? "MANUAL"
        : options.movement === "assisted"
          ? "ASSISTED"
          : "AUTO MOVE";
    for (const button of this.root.querySelectorAll<HTMLButtonElement>(
      "[data-shot]",
    )) {
      button.classList.toggle("is-shot", button.dataset.shot === selected);
      button.classList.toggle(
        "is-charging",
        stroke.charging && button.dataset.shot === selected,
      );
    }
    const incoming =
      match.phase === "rally" && match.lastHitter === 1 && match.velocity.z > 0;
    const cue = options.releaseCue;
    const c = options.assessment;
    this.timingDock.dataset.releaseIn = cue === null ? "" : cue.toFixed(5);
    this.timingDock.dataset.reachable = String(c?.canPrepare ?? false);
    this.timingDock.hidden =
      !options.comparison ||
      !options.active ||
      options.focus ||
      !incoming ||
      !options.visible ||
      cue === null ||
      cue > CONTACT_CONFIG.approachDuration ||
      cue < -0.24;
    this.timingDock.style.left = options.x + "px";
    this.timingDock.style.top = options.y + "px";
    this.timingDock.classList.toggle("unreachable", !!c && !c.canPrepare);
    const radius = String(readableApproachRadius(approachRadius(cue ?? 0.7)));
    this.approach.setAttribute("r", radius);
    this.timingDock
      .querySelector(".approach-circle-outline")!
      .setAttribute("r", radius);
    this.context.textContent =
      c?.cue || (options.indicatorMode === "contact" ? "CONTACT POSITION" : "");
    const target = options.contactTarget;
    const distance = target
      ? Math.hypot(target.x - options.x, target.y - options.y)
      : 0;
    const hideLeader =
      this.timingDock.hidden ||
      !target?.visible ||
      distance < 45 * options.indicatorScale + 10;
    this.leader.style.display = hideLeader ? "none" : "block";
    if (!hideLeader && target) {
      this.leader.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);
      const edge = (45 * options.indicatorScale + 7) / distance;
      for (const line of this.leader.querySelectorAll("line")) {
        line.setAttribute(
          "x1",
          String(options.x + (target.x - options.x) * edge),
        );
        line.setAttribute(
          "y1",
          String(options.y + (target.y - options.y) * edge),
        );
        line.setAttribute("x2", String(target.x));
        line.setAttribute("y2", String(target.y));
      }
      this.leader.querySelector("circle")!.setAttribute("cx", String(target.x));
      this.leader.querySelector("circle")!.setAttribute("cy", String(target.y));
    }
    if (match.feedback && match.feedback.at !== this.stamp) {
      this.stamp = match.feedback.at;
      this.feedbackReal = options.realTime;
    }
    const f = match.feedback,
      age = options.realTime - this.feedbackReal;
    this.feedback.hidden =
      !options.comparison || !options.active || !f || age > 1.05 || age < 0;
    if (f) {
      const reason = !f.contact
        ? f.label === "OUT OF REACH"
          ? "OUT OF REACH"
          : f.label.includes("EARLY")
            ? "EARLY"
            : f.label.includes("LATE")
              ? "LATE"
              : "MISS"
        : f.label;
      this.feedback.dataset.quality = !f.contact
        ? "miss"
        : reason.toLowerCase();
      if (this.feedback.dataset.stamp !== String(f.at)) {
        this.feedback.dataset.stamp = String(f.at);
        this.feedback.innerHTML = `<strong>${reason}</strong><small>${match.practice ? `${Math.round(f.error * 1000)} ms · ` : ""}${f.contact && f.context && f.context.compatibility < 0.6 ? "DIFFICULT SHOT SELECTION" : f.contact ? (f.variation?.replaceAll("-", " ").toUpperCase() ?? "") : f.label === "OUT OF REACH" ? "CONTACT UNREACHABLE" : "TIMING MISS"}</small>`;
      }
      this.feedback.style.left = options.feedbackX + "px";
      this.feedback.style.top =
        Math.min(
          innerHeight - 176,
          options.feedbackY + 45 * options.indicatorScale + 14,
        ) + "px";
      this.feedback.classList.toggle(
        "timing-success",
        !!f.contact && (reason === "PERFECT" || reason === "GOOD"),
      );
      this.feedback.style.opacity = String(Math.min(1, (1.05 - age) / 0.3));
    }
  }
}
