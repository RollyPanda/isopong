import { Vector3, type Camera } from "three";
import type { MatchEvent } from "../game/match";

// Keep the center hollow so the ball remains readable as it leaves the blade.
export class ContactBurst {
  private readonly mark = document.createElement("div");
  private readonly position = new Vector3();
  private readonly projected = new Vector3();
  private started = -Infinity;
  private size = 0;
  private duration = 0.16;

  constructor(parent: HTMLElement) {
    this.mark.className = "contact-burst";
    this.mark.setAttribute("aria-hidden", "true");
    this.mark.hidden = true;
    this.mark.innerHTML =
      '<svg viewBox="-24 -24 48 48"><g fill="none" stroke="currentColor" stroke-linecap="round"><circle r="8" stroke-width="1.3" opacity=".65"/><path d="M-11 -4l-7 -3m29 4 8 -2M-5 10l-3 6m13 -26 4 -7" stroke-width="2.2"/></g></svg>';
    parent.append(this.mark);
  }

  hit(event: MatchEvent, now: number) {
    this.started = now;
    this.position.copy(event.position);
    const local = event.side === 0;
    this.size = (local ? 31 : 21) + 23 * (event.power ?? 0.5);
    this.duration = event.perfectReturn ? 0.22 : 0.16;
    this.mark.style.color = event.perfectReturn
      ? "#ffda89"
      : event.cleanRun
        ? "#aff4df"
        : "#e2efff";
  }

  clear() {
    this.started = -Infinity;
    this.mark.hidden = true;
  }

  draw(now: number, camera: Camera, visible: boolean) {
    if (this.started === -Infinity) return;
    const t = (now - this.started) / this.duration;
    if (!visible || t >= 1 || t < 0) {
      this.clear();
      return;
    }
    const p = this.projected.copy(this.position).project(camera);
    this.mark.hidden =
      Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || Math.abs(p.z) > 1;
    if (this.mark.hidden) return;
    const size = this.size * (0.64 + 0.66 * (1 - (1 - t) ** 3));
    this.mark.style.transform = `translate(${((p.x + 1) * innerWidth) / 2}px, ${((1 - p.y) * innerHeight) / 2}px) translate(-50%, -50%) scale(${size / 48})`;
    this.mark.style.opacity = String(0.88 * (1 - t * t));
  }
}
