import type { FocusShot } from "../game/focus";
export class FocusHUD {
  readonly veil = document.createElement("div");
  readonly badge = document.createElement("div");
  readonly reticle = document.createElement("div");
  onActivate = () => {};
  key = "Z";
  private availability = document.createElement("button");
  private ring: SVGCircleElement;
  constructor(parent: HTMLElement) {
    this.veil.className = "focus-veil";
    this.veil.setAttribute("aria-hidden", "true");
    this.badge.className = "focus-badge";
    this.badge.setAttribute("role", "status");
    this.reticle.className = "focus-reticle";
    this.reticle.setAttribute("aria-hidden", "true");
    this.reticle.innerHTML =
      '<svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" stroke="currentColor" stroke-opacity=".35"/><circle class="focus-countdown" cx="24" cy="24" r="21" stroke="currentColor" stroke-width="1.6" stroke-dasharray="132" transform="rotate(-90 24 24)"/><path d="M20 24h8M24 20v8" stroke="currentColor"/></svg>';
    this.ring = this.reticle.querySelector(".focus-countdown")!;
    this.availability.className = "focus-availability";
    this.availability.innerHTML =
      '<kbd>Z</kbd><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2"/><path d="M16 2v7m0 14v7M2 16h7m14 0h7"/></svg><span><b>FOCUS READY</b><small>AFTER OPPONENT HIT</small></span>';
    this.availability.onclick = () => {
      this.onActivate();
      this.availability.blur();
    };
    parent.querySelector(".focus-slot")!.append(this.availability);
    parent.append(this.veil, this.badge, this.reticle);
  }
  update(
    focus: FocusShot,
    active: boolean,
    x: number,
    y: number,
    canArm = false,
    unifiedReticle = false,
  ) {
    const amount = Math.max(
      0,
      Math.min(1, (1 - focus.timeScale) / (1 - focus.config.slowMotionSpeed)),
    );
    this.veil.style.opacity = String(active ? amount : 0);
    this.badge.hidden = unifiedReticle || !active || !focus.active;
    this.reticle.hidden = unifiedReticle || !active || !focus.aiming;
    this.badge.textContent = focus.aiming
      ? `FOCUS · ${focus.remaining.toFixed(1)}s · Click to place`
      : "FOCUS · CONTACT";
    this.reticle.style.left = x + "px";
    this.reticle.style.top = y + "px";
    this.ring.style.strokeDashoffset = String(
      132 * (1 - focus.remaining / focus.config.maximumAimingDuration),
    );
    const state = focus.armed ? "ARMED" : focus.state;
    this.availability.dataset.focus = state;
    this.availability.querySelector("b")!.textContent = focus.armed
      ? "FOCUS ARMED"
      : focus.active
        ? "FOCUS ACTIVE"
        : focus.availability.available(0)
          ? "FOCUS READY"
          : "FOCUS USED";
    this.availability.querySelector("small")!.textContent = focus.armed
      ? "TIME YOUR STROKE"
      : focus.active
        ? "PRECISION AIM"
        : !focus.availability.available(0)
          ? "NEXT RALLY"
          : canArm
            ? `PRESS ${this.key} TO ARM`
            : "AFTER OPPONENT HIT";
    this.availability.disabled =
      !active || (!canArm && !focus.armed && !focus.aiming);
    this.availability.title = focus.armed
      ? "Time your chosen stroke to enter precision aiming"
      : `${this.key} · Arm Focus after an opponent hit`;
  }
}
