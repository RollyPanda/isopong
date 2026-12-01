import { curvedTimingGeometry } from "./curved-timing-model";
import { TARGET_TIMING_CONFIG } from "./target-timing-model";
import { PRACTICE_FEEDS } from "../game/balance";
import type { PracticePattern } from "../game/balance";
import type { ContactAssessment } from "../game/contact-evaluation";
import type { GameState } from "../core/state";
import type { Match } from "../game/match";
export class TrainingHUD {
  readonly panel = document.createElement("section");
  readonly debug = document.createElement("section");
  onMode = () => {};
  onReset = () => {};
  onPattern = (_pattern: PracticePattern) => {};
  onSpinScale = (_scale: number) => {};
  private open = false;
  private toggle = document.createElement("button");
  private stamp = -1;
  private latestFeedback: Match["feedback"] = null;
  private clock = -1;
  attempts = 0;
  contacts = 0;
  perfect = 0;
  errorTotal = 0;
  constructor(
    parent: HTMLElement,
    readonly state: GameState,
  ) {
    const mode = document.createElement("button");
    mode.className = "mode-button";
    mode.id = "practice-button";
    mode.textContent = "Practice";
    mode.title = "Switch match / practice";
    mode.onclick = () => {
      this.onMode();
      mode.blur();
    };
    parent.querySelector(".utility")!.prepend(mode);
    this.toggle.className = "training-toggle";
    this.toggle.textContent = "Training";
    this.toggle.setAttribute("aria-expanded", "false");
    this.toggle.onclick = () => {
      this.open = !this.open;
      this.toggle.setAttribute("aria-expanded", String(this.open));
      this.toggle.blur();
    };
    parent.querySelector(".utility")!.prepend(this.toggle);
    this.panel.className = "training-panel";
    this.panel.setAttribute("aria-label", "Practice training");
    this.panel.innerHTML = `<div class="training-heading"><strong>Practice</strong><button id="practice-reset" title="Reset practice">Reset</button></div><p>Hold a shot; release in the timing window.</p><div class="training-stats" aria-live="off"><span>Rally <b id="practice-rally">0</b></span><span>Best <b id="practice-best">0</b></span><span>Contact <b id="practice-contact">—</b></span><span>Perfect <b id="practice-perfect">0</b></span></div><label for="practice-pace">Ball pace <output id="pace-value">100%</output></label><input id="practice-pace" type="range" min="0.6" max="1.25" step="0.05" value="1"><label class="check"><input id="slow-training" type="checkbox"> Slow motion (50%)</label><label class="check"><input id="bounce-training" type="checkbox" checked> Predicted bounce</label><label class="check"><input id="path-training" type="checkbox"> Flight path</label><small id="practice-error">Timing average —</small>`;
    const feed = document.createElement("div");
    feed.className = "feed-controls";
    feed.innerHTML = `<label for="practice-feed">Incoming shot</label><select id="practice-feed">${Object.entries(
      PRACTICE_FEEDS,
    )
      .map(([key, value]) => `<option value="${key}">${value.label}</option>`)
      .join(
        "",
      )}</select><label for="feed-spin">Spin intensity <output id="feed-spin-value">100%</output></label><input id="feed-spin" type="range" min=".4" max="1.8" step=".1" value="1">`;
    this.panel.insertBefore(feed, this.panel.querySelector(".training-stats"));
    feed.querySelector<HTMLSelectElement>("#practice-feed")!.onchange = (e) =>
      this.onPattern((e.target as HTMLSelectElement).value as PracticePattern);
    feed.querySelector<HTMLInputElement>("#feed-spin")!.onchange = (e) => {
      const scale = +(e.target as HTMLInputElement).value;
      feed.querySelector("#feed-spin-value")!.textContent =
        Math.round(scale * 100) + "%";
      this.onSpinScale(scale);
    };
    this.panel.querySelector<HTMLButtonElement>("#practice-reset")!.onclick =
      () => this.onReset();
    this.panel.querySelector<HTMLInputElement>("#practice-pace")!.oninput = (
      e,
    ) => {
      state.pace = +(e.target as HTMLInputElement).value;
      this.panel.querySelector("#pace-value")!.textContent =
        Math.round(state.pace * 100) + "%";
    };
    for (const [id, key] of [
      ["slow-training", "slowMotion"],
      ["bounce-training", "showBounce"],
      ["path-training", "showTrajectory"],
    ] as const)
      this.panel.querySelector<HTMLInputElement>("#" + id)!.onchange = (e) =>
        (state[key] = (e.target as HTMLInputElement).checked);
    const settings = parent.querySelector("#settings-match")!;
    const advanced = document.createElement("div");
    advanced.className = "training-options";
    advanced.innerHTML = `<label class="check"><input id="target-assist" type="checkbox" checked> Landing target</label><label class="check"><input id="camera-assist" type="checkbox" checked> Gentle ball tracking</label><label class="check"><input id="debug-toggle" type="checkbox"> Developer overlay <kbd>F3</kbd></label><p>Placement stays independent of your view. Disable indicators or camera tracking for an unassisted court.</p>`;
    const movement = document.createElement("div");
    movement.className = "movement-setting";
    movement.innerHTML =
      '<label for="movement-mode">Footwork</label><select id="movement-mode"><option value="automatic">Automatic</option><option value="assisted" selected>Assisted (default)</option><option value="manual">Manual</option></select><p>WASD moves and adds spin. Assisted resumes automatic footwork after you release movement.</p>';
    movement.querySelector<HTMLSelectElement>("select")!.onchange = (e) =>
      (state.movementMode = (e.target as HTMLSelectElement)
        .value as GameState["movementMode"]);
    settings.insertBefore(movement, settings.querySelector("#reset-view"));
    settings.insertBefore(advanced, settings.querySelector("#reset-view"));
    for (const [id, key] of [
      ["target-assist", "showTarget"],
      ["camera-assist", "cameraAssist"],
      ["debug-toggle", "debug"],
    ] as const)
      advanced.querySelector<HTMLInputElement>("#" + id)!.onchange = (e) =>
        (state[key] = (e.target as HTMLInputElement).checked);
    this.debug.className = "debug-panel";
    this.debug.setAttribute("aria-label", "Gameplay developer overlay");
    parent.append(this.panel, this.debug);
    this.panel.hidden = true;
    this.debug.hidden = true;
  }
  reset() {
    this.attempts = this.contacts = this.perfect = this.errorTotal = 0;
    this.stamp = -1;
    this.latestFeedback = null;
  }
  update(
    match: Match,
    now: number,
    fps: number,
    paddleDistance: number,
    animation: string,
    extra?: {
      selected: string;
      focus: string;
      assessment: ContactAssessment | null;
      releaseCue?: number | null;
      predictedContactTime?: number | null;
      target?: { x: number; z: number };
      estimatedLanding?: { x: number; z: number; legal: boolean } | null;
      timingStyle?: string;
      lastInputError?: number | null;
    },
  ) {
    this.toggle.hidden = !this.state.practice;
    this.panel.hidden = !this.state.practice || !this.open;
    this.debug.hidden = !this.state.debug;
    const parent = this.panel.parentElement!;
    parent.dataset.training = String(this.state.practice);
    parent.querySelector("#practice-button")!.textContent = this.state.practice
      ? "Match"
      : "Practice";
    const f = match.feedback;
    if (f && f.at !== this.stamp) {
      this.stamp = f.at;
      this.latestFeedback = f;
      this.attempts++;
      if (f.contact) {
        this.contacts++;
        this.errorTotal += Math.abs(f.error);
        if (f.quality > 0.98) this.perfect++;
      }
    }
    if (now - this.clock < 0.1) return;
    this.clock = now;
    const text = (id: string, value: string) =>
      (this.panel.querySelector("#" + id)!.textContent = value);
    text("practice-rally", String(match.rally));
    text("practice-best", String(match.bestRally));
    text(
      "practice-contact",
      this.attempts
        ? Math.round((this.contacts / this.attempts) * 100) + "%"
        : "—",
    );
    text("practice-perfect", String(this.perfect));
    text(
      "practice-error",
      this.contacts
        ? `Timing average ${Math.round((this.errorTotal / this.contacts) * 1000)} ms`
        : "Timing average —",
    );
    if (!this.state.debug) return;
    const last = this.latestFeedback;
    const c = match.contact,
      actual = match.actualLanding,
      predicted = match.predictedLanding;
    const v = match.velocity;
    const context = extra?.assessment ?? match.lastAssessment[0];
    const rows = [
      ["Timing UI", extra?.timingStyle ?? "integrated"],
      [
        "Predicted contact time",
        context
          ? `${(extra?.predictedContactTime ?? match.time + context.after).toFixed(3)} s · ${Math.round(context.after * 1000)} ms away`
          : "—",
      ],
      [
        "Optimal release in",
        extra?.releaseCue != null
          ? `${Math.round(extra.releaseCue * 1000)} ms`
          : "—",
      ],
      [
        "Actual input release",
        extra?.lastInputError != null
          ? `${Math.round(extra.lastInputError * 1000)} ms`
          : "—",
      ],
      [
        "Green window",
        context
          ? extra?.timingStyle === "curved"
            ? `${Math.round(context.perfectTolerance * 2000)} ms PERFECT · ${((curvedTimingGeometry(0, context.perfectTolerance, context.canPrepare).greenEnd - curvedTimingGeometry(0, context.perfectTolerance, context.canPrepare).greenStart) * 100).toFixed(1)}% of curve · ${context.canPrepare ? "reachable" : "hidden: unreachable"}`
            : `${Math.round(context.goodTolerance * 2000)} ms GOOD · ${(context.goodTolerance * TARGET_TIMING_CONFIG.degreesPerSecond * 2).toFixed(1)}° · ${context.canPrepare ? "reachable" : "hidden: unreachable"}`
          : "—",
      ],
      [
        "Window adjustments",
        context
          ? `pace ${context.speed.toFixed(1)} · balance ${Math.round(context.balance * 100)}% · recovery ${Math.round(context.recovery * 1000)} ms · compatibility ${Math.round(context.compatibility * 100)}% · ${context.reasons.join(" / ") || "neutral"}`
          : "—",
      ],
      [
        "Aim target",
        extra?.target
          ? `${extra.target.x.toFixed(2)}, ${extra.target.z.toFixed(2)}`
          : "—",
      ],
      [
        "Modeled landing",
        extra?.estimatedLanding
          ? `${extra.estimatedLanding.x.toFixed(2)}, ${extra.estimatedLanding.z.toFixed(2)} · ${extra.estimatedLanding.legal ? "table" : "out / net"}`
          : "—",
      ],
      [
        "Selected / variation",
        `${extra?.selected ?? "topspin"} / ${context?.variation ?? "—"}`,
      ],
      ["Focus state", extra?.focus ?? "READY"],
      [
        "Incoming velocity",
        context
          ? `${context.incoming.x.toFixed(2)}, ${context.incoming.y.toFixed(2)}, ${context.incoming.z.toFixed(2)}`
          : "—",
      ],
      [
        "Incoming spin",
        context
          ? `T/B ${context.spin.toFixed(2)} · side ${context.sideSpin.toFixed(2)}`
          : "—",
      ],
      [
        "Predicted bounce",
        context?.bounce
          ? `${context.bounce.x.toFixed(2)}, ${context.bounce.z.toFixed(2)}`
          : "—",
      ],
      [
        "Contact / reaction",
        context
          ? `${context.point.x.toFixed(2)}, ${context.point.y.toFixed(2)}, ${context.point.z.toFixed(2)} / ${Math.round(context.after * 1000)} ms`
          : "—",
      ],
      [
        "Preparation / recovery",
        context
          ? `${Math.round(context.preparation * 1000)} / ${Math.round(context.recovery * 1000)} ms`
          : "—",
      ],
      [
        "Compatibility / max force",
        context
          ? `${Math.round(context.compatibility * 100)}% / ${Math.round(context.maxPower * 100)}%`
          : "—",
      ],
      [
        "Timing good / perfect",
        context
          ? `±${Math.round(context.goodTolerance * 1000)} / ±${Math.round(context.perfectTolerance * 1000)} ms`
          : "—",
      ],
      [
        "Displacement / balance",
        context
          ? `${context.displacement.toFixed(2)} m / ${Math.round(context.balance * 100)}%`
          : "—",
      ],
      ["Weakened by", context?.reasons.join(" · ") || "—"],
      [
        "Outgoing velocity",
        `${match.lastOutgoing.velocity.x.toFixed(2)}, ${match.lastOutgoing.velocity.y.toFixed(2)}, ${match.lastOutgoing.velocity.z.toFixed(2)}`,
      ],
      [
        "Outgoing spin",
        `${match.lastOutgoing.spin.toFixed(2)} / ${match.lastOutgoing.sideSpin.toFixed(2)}`,
      ],
      [
        "Velocity",
        `${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)} m/s`,
      ],
      [
        "Spin",
        `T/B ${match.spin.toFixed(2)} · side ${match.sideSpin.toFixed(2)}`,
      ],
      [
        "Predicted landing",
        predicted
          ? `${predicted.x.toFixed(2)}, ${predicted.z.toFixed(2)}`
          : "—",
      ],
      [
        "Actual landing",
        actual ? `${actual.x.toFixed(2)}, ${actual.z.toFixed(2)}` : "—",
      ],
      [
        "Timing",
        last ? `${Math.round(last.error * 1000)} ms · ${last.label}` : "—",
      ],
      [
        "Paddle / ball",
        Number.isFinite(paddleDistance)
          ? `${(paddleDistance * 100).toFixed(1)} cm`
          : "—",
      ],
      ["Stroke", c?.strokeType ?? "ready"],
      ["Power", c ? `${Math.round(c.power * 100)}%` : "—"],
      ["Miss reason", f && !f.contact ? f.label : match.pointText || "—"],
      ["Animation", animation],
      ["Simulation", `${fps} FPS · 240 Hz · ${match.physicsSteps} steps`],
    ];
    this.debug.replaceChildren(
      ...rows.map(([label, value]) => {
        const row = document.createElement("div"),
          name = document.createElement("span"),
          val = document.createElement("b");
        name.textContent = label;
        val.textContent = value;
        row.append(name, val);
        return row;
      }),
    );
  }
}
