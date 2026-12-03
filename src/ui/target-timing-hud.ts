import {
  CURVED_METER_CONFIG as CM,
  curvedTimingGeometry,
  curvedRibbon,
  curvedMarker,
} from "./curved-timing-model";
import type { ContactAssessment } from "../game/contact-evaluation";
import { evaluatedTiming } from "../game/contact-evaluation";
import type { FocusShot } from "../game/focus";
import type { GameState } from "../core/state";
import type { Match } from "../game/match";
import {
  TARGET_TIMING_CONFIG as C,
  targetTimingGeometry,
  ringArc,
} from "./target-timing-model";
export class TargetTimingHUD {
  readonly root = document.createElement("div");
  readonly estimate = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg",
  );
  private release: {
    at: number;
    simTime: number;
    error: number;
    tolerance: number;
    perfectTolerance: number;
    label: string;
    reachable: boolean;
  } | null = null;
  private latestInputError: number | null = null;
  private curveOpen = 0;
  private previousReal = 0;
  private rallyId = -1;
  private feedbackStamp = -1;
  private feedbackAt = -1;
  private feedbackText = "";
  constructor(parent: HTMLElement) {
    this.root.className = "target-timing-reticle";
    this.root.setAttribute("aria-label", "Aim and shot timing");
    this.root.innerHTML = `<svg viewBox="0 0 140 140" fill="none" aria-hidden="true"><path class="reticle-offset-line"/><g class="target-timing-ring"><circle class="target-ring-outline" cx="70" cy="70" r="50"/><circle class="target-ring-track" cx="70" cy="70" r="50"/><circle class="target-ring-accent" cx="70" cy="70" r="58"/><path class="target-green-zone"/><g class="target-timing-marker"><path d="M112 70h18"/><circle cx="120" cy="70" r="4"/></g><circle class="target-focus-countdown" cx="70" cy="70" r="50" pathLength="100" transform="rotate(-90 70 70)"/></g><path class="target-aim-outline" d="M60 70h7m6 0h7M70 60v7m0 6v7"/><path class="target-aim-cross" d="M60 70h7m6 0h7M70 60v7m0 6v7"/><path class="target-aim-diamond" d="M70 61l9 9-9 9-9-9z"/><circle class="target-aim-open-ring" cx="70" cy="70" r="7"/><circle class="target-aim-dot" cx="70" cy="70" r="1.7"/></svg><div class="adjacent-target-meter" aria-hidden="true"><span class="adjacent-green-zone"></span><i></i></div><div class="target-contact-state"></div><div class="target-release-feedback" role="status" aria-live="polite"></div>`;
    const curved = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    curved.classList.add("curved-target-meter");
    curved.setAttribute("viewBox", "-70 -260 160 280");
    curved.setAttribute("aria-hidden", "true");
    curved.innerHTML = `<path class="curved-root-link"/><g class="curved-meter-open"><path class="curved-meter-track" d="${curvedRibbon()}"/><path class="curved-meter-fill"/><path class="curved-perfect-zone"/><path class="curved-release-marker"/></g>`;
    this.root.append(curved);
    const charge = document.createElement("div");
    charge.className = "target-base-charge";
    charge.setAttribute("aria-hidden", "true");
    charge.innerHTML = "<i></i>";
    this.root.append(charge);
    this.estimate.classList.add("target-landing-estimate");
    this.estimate.setAttribute("aria-hidden", "true");
    this.estimate.innerHTML = '<line/><circle r="4"/>';
    parent.append(this.estimate, this.root);
  }
  get latestReleaseError() {
    return this.latestInputError;
  }
  recordRelease(
    error: number,
    context: ContactAssessment,
    realTime: number,
    simulationTime: number,
  ) {
    this.latestInputError = error;
    this.release = {
      at: realTime,
      simTime: simulationTime,
      error,
      tolerance: context.goodTolerance,
      perfectTolerance: context.perfectTolerance,
      reachable: context.canPrepare,
      label: context.canPrepare
        ? evaluatedTiming(error, context).label
        : "MISS",
    };
    this.feedbackText = this.release.label;
    this.feedbackAt = realTime;
  }
  update(
    match: Match,
    context: ContactAssessment | null,
    cue: number | null,
    focus: FocusShot,
    state: GameState,
    o: {
      active: boolean;
      realTime: number;
      x: number;
      y: number;
      visible: boolean;
      scale: number;
      estimated: { x: number; y: number; visible: boolean } | null;
      charging: boolean;
      charge: number;
    },
  ) {
    if (this.rallyId !== match.rallyId) {
      this.rallyId = match.rallyId;
      this.release = null;
      this.latestInputError = null;
      this.feedbackAt = -1;
      this.feedbackStamp = -1;
    }
    const unified = state.timingUIStyle !== "circles";
    this.root.hidden = !unified || !o.active || !o.visible;
    this.root.style.left = `${o.x}px`;
    this.root.style.top = `${o.y}px`;
    this.root.style.width = this.root.style.height = `${140 * o.scale}px`;
    this.root.style.opacity = String(state.reticleOpacity);
    this.root.dataset.style = state.timingUIStyle;
    this.root.parentElement!.dataset.timingStyle = state.timingUIStyle;
    this.root.dataset.idle = state.idleReticleStyle;
    const incoming =
      match.phase === "rally" && match.lastHitter === 1 && match.velocity.z > 0;
    if (
      this.release &&
      match.contact?.side === 1 &&
      match.contact.at > this.release.simTime
    )
      this.release = null;
    const curvedMode = state.timingUIStyle === "curved";
    const frozen =
      this.release &&
      o.realTime - this.release.at <
        (curvedMode ? CM.releaseHold : C.releaseHold);
    const assessment = context;
    const displayCue = frozen ? -this.release!.error : (cue ?? Infinity);
    const showTiming =
      (incoming && cue !== null && cue <= 0.72 && cue >= -0.24) || !!frozen;
    const curve = curvedTimingGeometry(
      displayCue,
      frozen
        ? this.release!.perfectTolerance
        : (assessment?.perfectTolerance ?? 0),
      frozen ? this.release!.reachable : (assessment?.canPrepare ?? false),
    );
    const wantOpen =
      curvedMode && o.active && (o.charging || !!frozen || focus.aiming);
    const realDt = Math.min(0.05, Math.max(0, o.realTime - this.previousReal));
    this.previousReal = o.realTime;
    this.curveOpen = state.reducedMotion
      ? Number(wantOpen)
      : this.curveOpen +
        (Number(wantOpen) - this.curveOpen) *
          (1 - Math.exp(-realDt * CM.expansionRate));
    this.root.classList.toggle("curved-idle", !wantOpen);
    this.root.classList.toggle(
      "curved-perfect-release",
      !!frozen && this.release!.label === "PERFECT",
    );
    const curvedSVG = this.root.querySelector<SVGSVGElement>(
      ".curved-target-meter",
    )!;
    curvedSVG.style.width = `${160 * o.scale}px`;
    curvedSVG.style.height = `${280 * o.scale}px`;
    curvedSVG.style.left = `calc(50% - ${70 * o.scale}px)`;
    curvedSVG.style.top = `calc(50% - ${260 * o.scale}px)`;
    curvedSVG.style.opacity = String(this.curveOpen);
    const dx =
      state.reticleOffsetX +
      (state.curvedMeterPlacement === "side" ? CM.sideOffsetX : 0);
    const dy =
      state.reticleOffsetY +
      (state.curvedMeterPlacement === "side" ? CM.sideOffsetY : 0);
    const openGroup =
      curvedSVG.querySelector<SVGGElement>(".curved-meter-open")!;
    openGroup.setAttribute(
      "transform",
      `translate(${dx} ${dy}) scale(1 ${this.curveOpen})`,
    );
    curvedSVG
      .querySelector(".curved-root-link")!
      .setAttribute("d", `M0 0L${dx} ${dy}`);
    const fillProgress = focus.aiming
      ? focus.remaining / focus.config.maximumAimingDuration
      : showTiming
        ? curve.fill
        : 0;
    curvedSVG
      .querySelector(".curved-meter-fill")!
      .setAttribute("d", curvedRibbon(0, fillProgress));
    const perfectZone = curvedSVG.querySelector<SVGPathElement>(
      ".curved-perfect-zone",
    )!;
    perfectZone.setAttribute(
      "d",
      curve.showGreen ? curvedRibbon(curve.greenStart, curve.greenEnd) : "",
    );
    perfectZone.style.display =
      wantOpen && showTiming && curve.showGreen && !focus.aiming ? "" : "none";
    const curveRelease = curvedSVG.querySelector<SVGPathElement>(
      ".curved-release-marker",
    )!;
    curveRelease.setAttribute(
      "d",
      curvedMarker(focus.aiming ? fillProgress : curve.marker),
    );
    curveRelease.style.display =
      (showTiming || focus.aiming) && this.curveOpen > 0.05 ? "" : "none";
    curveRelease.classList.toggle(
      "late",
      !focus.aiming && displayCue < -(assessment?.perfectTolerance ?? 0.02),
    );
    const baseCharge = this.root.querySelector<HTMLElement>(
      ".target-base-charge",
    )!;
    baseCharge.hidden = !curvedMode || !o.charging || focus.aiming;
    baseCharge.style.width = `${28 * o.scale}px`;
    baseCharge.querySelector<HTMLElement>("i")!.style.width =
      `${o.charge * 100}%`;
    this.root.dataset.expansion = this.curveOpen.toFixed(3);
    const geometry = targetTimingGeometry(
      displayCue,
      frozen ? this.release!.tolerance : (assessment?.goodTolerance ?? 0),
      frozen ? this.release!.reachable : (assessment?.canPrepare ?? false),
    );
    this.root.dataset.releaseIn = cue === null ? "" : cue.toFixed(5);
    this.root.dataset.reachable = String(assessment?.canPrepare ?? false);
    this.root.dataset.windowMs = String(
      Math.round(
        (curvedMode
          ? (assessment?.perfectTolerance ?? 0)
          : (assessment?.goodTolerance ?? 0)) * 2000,
      ),
    );
    this.root.classList.toggle(
      "in-window",
      showTiming &&
        (curvedMode ? curve.inside : geometry.inside) &&
        !focus.aiming,
    );
    this.root.classList.toggle("release-frozen", !!frozen);
    this.root.classList.toggle("focus-aiming", focus.aiming);
    const group = this.root.querySelector<SVGGElement>(".target-timing-ring")!;
    const ox = state.reticleOffsetX,
      oy = state.reticleOffsetY;
    group.setAttribute("transform", `translate(${ox} ${oy})`);
    const connector = this.root.querySelector<SVGPathElement>(
      ".reticle-offset-line",
    )!;
    connector.setAttribute("d", `M70 70L${70 + ox} ${70 + oy}`);
    connector.style.display = ox || oy ? "" : "none";
    const zone = this.root.querySelector<SVGPathElement>(".target-green-zone")!;
    zone.setAttribute(
      "d",
      geometry.showGreen ? ringArc(geometry.zoneStart, geometry.zoneEnd) : "",
    );
    zone.style.display =
      showTiming && geometry.showGreen && !focus.aiming ? "" : "none";
    const marker = this.root.querySelector<SVGGElement>(
      ".target-timing-marker",
    )!;
    marker.setAttribute(
      "transform",
      `rotate(${Number.isFinite(geometry.angle) ? geometry.angle : -90} 70 70)`,
    );
    marker.style.display = showTiming && !focus.aiming ? "" : "none";
    const countdown = this.root.querySelector<SVGCircleElement>(
      ".target-focus-countdown",
    )!;
    countdown.style.strokeDashoffset = String(
      100 * (1 - focus.remaining / focus.config.maximumAimingDuration),
    );
    const meter = this.root.querySelector<HTMLElement>(
      ".adjacent-target-meter",
    )!;
    meter.style.width = `${150 * o.scale}px`;
    meter.style.height = `${Math.max(10, 13 * o.scale)}px`;
    meter.hidden =
      state.timingUIStyle !== "adjacent" || !showTiming || focus.aiming;
    meter.querySelector<HTMLElement>("i")!.style.left =
      `${geometry.meterPosition * 100}%`;
    const meterZone = meter.querySelector<HTMLElement>("span")!;
    meterZone.style.left = `${(0.5 - geometry.meterHalfWindow) * 100}%`;
    meterZone.style.width = `${geometry.meterHalfWindow * 200}%`;
    meterZone.hidden = !geometry.showGreen;
    const status = this.root.querySelector<HTMLElement>(
      ".target-contact-state",
    )!;
    status.textContent = focus.aiming
      ? `FOCUS · ${focus.remaining.toFixed(1)}s · CLICK`
      : incoming
        ? !assessment?.canPrepare
          ? "OUT OF REACH"
          : assessment.compatibility < 0.6 || assessment.balance < 0.6
            ? "LIMITED CONTROL"
            : assessment.cue || ""
        : "";
    status.classList.toggle(
      "limited",
      incoming &&
        (!assessment?.canPrepare ||
          assessment.compatibility < 0.6 ||
          assessment.balance < 0.6),
    );
    if (match.feedback && match.feedback.at !== this.feedbackStamp) {
      this.feedbackStamp = match.feedback.at;
      this.feedbackText = match.feedback.contact
        ? match.feedback.label
        : match.feedback.label.includes("EARLY")
          ? "EARLY"
          : match.feedback.label.includes("LATE")
            ? "LATE"
            : "MISS";
      this.feedbackAt = o.realTime;
    }
    const feedback = this.root.querySelector<HTMLElement>(
      ".target-release-feedback",
    )!;
    feedback.hidden =
      focus.aiming ||
      o.realTime - this.feedbackAt > C.feedbackDuration ||
      this.feedbackAt < 0;
    const text = `${this.feedbackText}<small>TIMING${match.practice && this.release ? ` · ${Math.round(this.release.error * 1000)} ms` : ""}</small>`;
    if (feedback.innerHTML !== text) feedback.innerHTML = text;
    feedback.dataset.quality = this.feedbackText.toLowerCase();
    feedback.style.opacity = String(
      Math.min(
        1,
        Math.max(
          0,
          (C.feedbackDuration - (o.realTime - this.feedbackAt)) / 0.25,
        ),
      ),
    );
    const estimated = o.estimated;
    const showEstimate =
      !this.root.hidden &&
      !focus.aiming &&
      incoming &&
      estimated?.visible &&
      Math.hypot(estimated.x - o.x, estimated.y - o.y) > 7;
    this.estimate.style.display = showEstimate ? "" : "none";
    this.estimate.style.opacity = String(state.reticleOpacity * 0.75);
    if (showEstimate && estimated) {
      this.estimate.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);
      const line = this.estimate.querySelector("line")!;
      for (const [key, value] of Object.entries({
        x1: o.x,
        y1: o.y,
        x2: estimated.x,
        y2: estimated.y,
      }))
        line.setAttribute(key, String(value));
      this.estimate
        .querySelector("circle")!
        .setAttribute("cx", String(estimated.x));
      this.estimate
        .querySelector("circle")!
        .setAttribute("cy", String(estimated.y));
    }
  }
}
