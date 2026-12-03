import type { Match, MatchEvent } from "../game/match";
import {
  contactTotals,
  DAILY_GOAL,
  loadProgress,
  saveProgress,
  recordBest,
  recordResult,
  resultText,
} from "../player/progress";
import type { Result } from "../player/progress";
import "./session-experience.css";
/** Presentation/progress only: observes resolved physics events; never changes timing. */
export class SessionExperience {
  private panel = document.createElement("section");
  private result = document.createElement("section");
  private progress = loadProgress();
  private id = crypto.randomUUID();
  private returns = 0;
  private perfect = 0;
  private served = false;
  private completed = false;
  private final: Result | null = null;
  private dismissed = false;
  private renderStamp = "";
  onRematch = () => {};
  onBeginMatch = () => {};
  constructor(
    parent: HTMLElement,
    private learn: boolean,
    private key: () => string,
  ) {
    this.panel.className = "rally-coach";
    this.panel.setAttribute("aria-label", "Rally guide");
    this.result.className = "session-result";
    this.result.setAttribute("aria-label", "Match result");
    this.result.hidden = true;
    this.panel.innerHTML =
      '<strong></strong><p></p><button type="button" class="coach-dismiss">Hide guide</button><button type="button" class="coach-play" hidden>Play a match</button>';
    this.panel.querySelector<HTMLButtonElement>(".coach-dismiss")!.onclick =
      () => {
        this.dismissed = true;
        this.panel.hidden = true;
      };
    this.panel.querySelector<HTMLButtonElement>(".coach-play")!.onclick =
      () => {
        this.learn = false;
        this.onBeginMatch();
      };
    this.result.innerHTML =
      '<h2></h2><p></p><p class="result-stats"></p><div><button type="button" class="result-rematch">Play again</button><button type="button" class="result-share">Share result</button><a href="/party?create=1">Challenge a friend</a><a href="/">Lobby</a></div><small role="status"></small>';
    this.result.querySelector<HTMLButtonElement>(".result-rematch")!.onclick =
      () => this.onRematch();
    this.result.querySelector<HTMLButtonElement>(".result-share")!.onclick =
      async () => {
        if (!this.final) return;
        try {
          const text = resultText(this.final);
          if (navigator.share)
            await navigator.share({ title: "IsoPong result", text });
          else {
            await navigator.clipboard.writeText(text);
            this.result.querySelector("small")!.textContent = "Result copied.";
          }
        } catch {
          this.result.querySelector("small")!.textContent =
            "Sharing unavailable. Your result is saved in Progress.";
        }
      };
    parent.append(this.panel, this.result);
  }
  reset() {
    this.id = crypto.randomUUID();
    this.returns = 0;
    this.perfect = 0;
    this.served = false;
    this.completed = false;
    this.final = null;
    this.result.hidden = true;
    this.renderStamp = "";
  }
  update(match: Match, events: MatchEvent[], _active: boolean) {
    if (this.completed && match.phase !== "match") this.reset();
    const contacts = contactTotals(events);
    this.returns += contacts.returns;
    this.perfect += contacts.perfect;
    if (events.some((e) => e.kind === "paddle")) this.served = true;
    if (
      match.bestRally > this.progress.daily.best ||
      match.bestRally > this.progress.bestRally
    ) {
      this.progress = recordBest(this.progress, match.bestRally);
      saveProgress(this.progress);
    }
    if (this.returns >= 3 && !this.progress.tutorial) {
      this.progress.tutorial = true;
      saveProgress(this.progress);
    }
    const stamp = [
      match.phase,
      match.practice,
      match.difficulty,
      ...match.games,
      match.bestRally,
      match.server,
      this.returns,
      this.perfect,
      this.served,
      this.learn,
      this.dismissed,
      this.progress.tutorial,
      this.progress.daily.best,
    ].join("|");
    if (stamp === this.renderStamp) return;
    this.renderStamp = stamp;
    this.panel.hidden =
      this.dismissed ||
      (!this.learn && this.progress.tutorial) ||
      match.phase === "match";
    const done = this.learn && this.returns >= 3;
    this.panel.querySelector("strong")!.textContent = done
      ? "You’re ready for a match."
      : this.learn
        ? "Your first rally"
        : `Today’s rally goal: ${Math.min(DAILY_GOAL, this.progress.daily.best)} / ${DAILY_GOAL}`;
    this.panel.querySelector("p")!.textContent = done
      ? "Three returns made. Keep practicing or try Beginner."
      : this.returns
        ? "Hold a shot key, then release in green. Mouse aims. Footwork is assisted."
        : this.served
          ? "Return the next ball with a quick click. No charge needed."
          : match.server === 1
            ? `Press ${this.key()} to receive a practice feed. Then quick-click to return. Footwork moves you toward the ball.`
            : `Press ${this.key()} to serve. Then quick-click to return. Footwork moves you toward the ball.`;
    this.panel.querySelector<HTMLButtonElement>(".coach-play")!.hidden = !done;
    if (match.phase === "match" && !match.practice && !this.completed) {
      this.completed = true;
      this.final = {
        id: this.id,
        at: Date.now(),
        mode: "solo",
        opponent: match.difficulty,
        won: match.winner === 0,
        games: [...match.games],
        bestRally: match.bestRally,
        returns: this.returns,
        perfect: this.perfect,
      };
      this.progress = recordResult(this.progress, this.final);
      saveProgress(this.progress);
      this.result.querySelector("h2")!.textContent = this.final.won
        ? "Well played. You won."
        : "One more match?";
      this.result.querySelector("p")!.textContent =
        `${match.games[0]}–${match.games[1]} sets · ${match.difficulty} CPU`;
      this.result.querySelector(".result-stats")!.textContent =
        `${match.bestRally} best rally · ${this.returns} ${this.returns === 1 ? "return" : "returns"} · ${this.perfect} perfect ${this.perfect === 1 ? "contact" : "contacts"}`;
    }
    this.result.hidden = !this.completed;
  }
}
