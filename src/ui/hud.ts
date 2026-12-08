import { VIEW } from "../core/config";
import { APP_VERSION } from "../core/version";
import { createDevControls } from "./dev-controls";
import { loadBindings, keyName, type Action } from "../player/bindings";
import { createKeybindMenu } from "./keybind-menu";
import type { GameState } from "../core/state";
import type { Match, Difficulty } from "../game/match";
const gear =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/></svg>';
const fullscreen =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg>';
export class HUD {
  readonly bindings = loadBindings();
  onBindings = () => {};
  saveSettings = () => {};
  key(action: Action) {
    return keyName(this.bindings[action]);
  }
  readonly root = document.createElement("div");
  onEnter = () => {};
  onPause = () => {};
  onNewMatch = () => {};
  onDifficulty = (_difficulty: Difficulty) => {};
  onSound = (_muted: boolean) => {};
  private matchSnapshot = "";
  private muted = false;
  onFov = (n: number) => {};
  onQuality = (q: "high" | "balanced") => {};
  onReset = () => {};
  private fps: HTMLElement;
  private entry: HTMLElement;
  private enter: HTMLButtonElement;
  private status: HTMLElement;
  constructor(readonly state: GameState) {
    this.root.className = "hud";
    this.root.innerHTML = `
      <header class="topbar">
        <div class="brand" aria-label="RALLY"><svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M3 27 17 5h6L9 27ZM14 22 25 5h5L19 22Z"/></svg><span>RALLY</span><small>/ PingPong FPS</small><span class="version">${APP_VERSION}</span></div>
        <div class="scoreboard" aria-label="Score: You zero, opponent zero">
          <div class="score-side score-blue"><div class="competitor blue"><span>YOU</span><span class="serve-dot" title="Your serve"></span></div><strong id="player-score">0</strong></div>
          <div class="match"><span id="game-label">GAME 1</span><small id="sets-label">BEST OF 3</small><div class="set-progress" aria-hidden="true"><i></i><i></i><i></i></div></div>
          <div class="score-side score-red"><strong id="opponent-score">0</strong><div class="competitor red"><span>CPU</span></div></div>
        </div>
        <nav class="utility" aria-label="Game options"><span class="local">VS COMPUTER</span><span id="fps" hidden></span><button class="icon-button" id="fullscreen" aria-label="Toggle fullscreen" title="Fullscreen">${fullscreen}</button><button class="icon-button" id="settings-button" aria-label="Open settings" aria-expanded="false" title="Settings">${gear}<span>Settings</span></button></nav>
      </header>
      <div class="court-label"><span>RALLY CLUB</span><span>COURT 01</span></div>
      <div class="crosshair" aria-hidden="true"></div>
      <div class="entry" id="entry"><div><span class="entry-title">Play the first point.</span><span class="entry-subtitle">Aim on the table. Hold a shot. Release when the marker enters green.</span></div><button id="enter">PLAY MATCH <kbd>ENTER</kbd></button><span class="entry-note">Mouse aims · Esc pauses</span><button class="entry-camera" id="cycle-view" aria-label="Switch camera view"></button></div>
      <div class="bottom-hud" id="prompts">
        <div class="stance"><span class="stance-line"></span><div><span class="stance-title" id="stance-title">SPACE TO SERVE</span><small id="stance-subtitle">Move, aim, click near contact</small></div><span class="stance-line"></span></div>
      </div>
      <dialog class="settings" id="settings" aria-labelledby="settings-title">
        <div class="settings-heading"><h2 id="settings-title">Settings</h2><button class="icon-button" id="close-settings" aria-label="Close settings">×</button></div>
        <div class="settings-tabs" role="tablist" aria-label="Settings sections">
          <button role="tab" id="tab-match" aria-controls="settings-match" aria-selected="true">Match</button>
          <button role="tab" id="tab-controls" aria-controls="settings-controls" aria-selected="false" tabindex="-1">Keybinds</button>
          <button role="tab" id="tab-target" aria-controls="settings-target" aria-selected="false" tabindex="-1">Target</button>
        </div>
        <div class="settings-body"><section id="settings-target" role="tabpanel" aria-labelledby="tab-target" hidden>
        <label for="timing-ui-style">Timing UI</label><select id="timing-ui-style"><option value="curved">Curved target-rooted meter</option><option value="integrated">Integrated target reticle (Option A)</option><option value="adjacent">Adjacent timing meter near target</option><option value="circles">Previous approach circles</option></select>
        <label for="curved-meter-placement">Curved meter placement</label><select id="curved-meter-placement"><option value="side">Slightly right of target</option><option value="direct">Directly above target</option></select>
        <label for="idle-reticle-style">Target icon</label><select id="idle-reticle-style"><option value="crosshair">Small crosshair</option><option value="dot">Minimal dot</option><option value="diamond">Diamond</option><option value="ring">Open ring</option></select>
        <label for="timing-indicator-mode">Previous circles position</label><select id="timing-indicator-mode"><option value="ball">Ball-centered approach circles</option><option value="contact">Predicted contact-position approach circles</option><option value="fixed">Fixed central approach circles</option></select>
        <label for="timing-indicator-size">Meter / indicator size <output id="timing-indicator-size-value">100%</output></label><input id="timing-indicator-size" type="range" min="50" max="200" step="5" value="100"><p class="timing-setting-help" id="timing-reading-help">Aim with the target icon. Release as the white marker enters green. Gold on the shot button shows charge; a small gold dot shows the modeled landing for a well-timed contact. Perfect timing does not guarantee placement.</p>
        <label for="reticle-opacity">Meter / reticle opacity <output id="reticle-opacity-value">95%</output></label><input id="reticle-opacity" type="range" min="35" max="100" step="5" value="95">
        <label for="reticle-offset-x">Meter horizontal offset <output id="reticle-offset-x-value">0</output></label><input id="reticle-offset-x" type="range" min="-40" max="40" step="2" value="0">
        <label for="reticle-offset-y">Meter vertical offset <output id="reticle-offset-y-value">0</output></label><input id="reticle-offset-y" type="range" min="-40" max="40" step="2" value="0"><p class="timing-setting-help">Offsets move the timing display; the icon stays on the exact aim point. Display settings leave timing difficulty unchanged.</p>
        </section><section id="settings-match" role="tabpanel" aria-labelledby="tab-match">
        <label for="camera-view">Camera view</label><select id="camera-view"><option value="firstPerson">First person · 3D</option><option value="court">Full court · 2D</option></select>
        <label for="fov">First-person field of view <output id="fov-value">${VIEW.defaultFov}°</output></label><input id="fov" type="range" min="45" max="90" value="${VIEW.defaultFov}"/>
        <label for="sensitivity">Mouse sensitivity <output id="sensitivity-value">1.0</output></label><input id="sensitivity" type="range" min="0.3" max="2.2" step="0.1" value="1"/>
        <label for="quality">Rendering quality</label><select id="quality"><option value="high">High</option><option value="balanced">Balanced</option></select>
        <label for="difficulty">Opponent difficulty</label><select id="difficulty"><option value="beginner" selected>Beginner</option><option value="club">Club</option><option value="expert">Expert</option></select>
        <label class="check"><input type="checkbox" id="sound-toggle" checked/> Sound <kbd>M</kbd></label>
        <label class="check"><input type="checkbox" id="fps-toggle"/> Show FPS <kbd>F</kbd></label>
        <label class="check"><input type="checkbox" id="motion-toggle" ${state.reducedMotion ? "checked" : ""}/> Reduce motion</label>
        <button class="reset-button" id="reset-view">Reset position & view</button>
        <button class="reset-button" id="new-match">Start a new match <kbd>N</kbd></button>
        </section><section id="settings-controls" role="tabpanel" aria-labelledby="tab-controls" hidden></section></div>
      </dialog>
      <div class="point-callout" id="point-callout" role="status" aria-live="polite" hidden><strong id="point-title"></strong><span id="point-detail"></span></div>
      <div class="notice" id="notice" role="status" aria-live="polite"></div>
      <div class="small-screen">Best experienced on a desktop with a mouse and keyboard.</div>`;
    document.querySelector("#app")!.append(this.root);
    const el = <T extends HTMLElement>(id: string) =>
      this.root.querySelector<T>("#" + id)!;
    this.fps = el("fps");
    this.entry = el("entry");
    this.enter = el("enter");
    this.status = el("stance-title");
    this.enter.onclick = () => this.onEnter();
    document.addEventListener("keydown", (e) => {
      if (
        e.code === "Enter" &&
        state.mode !== "active" &&
        !el<HTMLDialogElement>("settings").open &&
        !(e.target as HTMLElement).matches("input,select,button")
      ) {
        e.preventDefault();
        this.onEnter();
      }
    });
    const panel = el<HTMLDialogElement>("settings");
    createDevControls(panel, () => this.onNewMatch());
    const tabs = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    );
    const cancelCapture = createKeybindMenu(
      el("settings-controls"),
      this.bindings,
      () => {
        this.matchSnapshot = "";
        this.onBindings();
      },
    );
    const selectTab = (tab: HTMLButtonElement) => {
      cancelCapture();
      for (const item of tabs) {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
        el(item.getAttribute("aria-controls")!).hidden = !selected;
      }
      panel.querySelector(".settings-body")!.scrollTop = 0;
    };
    tabs.forEach((tab, index) => {
      tab.onclick = () => selectTab(tab);
      tab.onkeydown = (e) => {
        const step =
          e.code === "ArrowLeft" ? -1 : e.code === "ArrowRight" ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = tabs[(index + step + tabs.length) % tabs.length];
        selectTab(next);
        next.focus();
      };
    });
    panel.addEventListener("keydown", (e) => {
      e.stopPropagation();
    });
    panel.onclose = () => {
      cancelCapture();
      el("settings-button").setAttribute("aria-expanded", "false");
      el("settings-button").focus();
    };
    const openSettings = () => {
      if (document.pointerLockElement) document.exitPointerLock();
      else if (state.mode === "active") this.onPause();
      panel.showModal();
      el("settings-button").setAttribute("aria-expanded", "true");
      tabs.find((tab) => tab.tabIndex === 0)?.focus();
    };
    el("settings-button").onclick = openSettings;
    el("close-settings").onclick = () => panel.close();
    panel.addEventListener("click", (e) => {
      const box = panel.getBoundingClientRect();
      if (
        e.target === panel &&
        (e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom)
      )
        panel.close();
    });
    const view = el<HTMLSelectElement>("camera-view");
    const setView = () => {
      state.view = view.value as GameState["view"];
      const switchLabel =
        state.view === "court"
          ? "Switch to first person"
          : "Switch to 2D court";
      el("cycle-view").textContent = switchLabel;
      el("cycle-view").setAttribute("aria-label", switchLabel);
      el<HTMLInputElement>("fov").disabled = state.view === "court";
    };
    view.onchange = setView;
    el("cycle-view").onclick = () => {
      view.value = view.value === "court" ? "firstPerson" : "court";
      view.dispatchEvent(new Event("change", { bubbles: true }));
      el("cycle-view").blur();
    };
    setView();
    el("fullscreen").onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        this.notice("Fullscreen is unavailable in this browser.");
      }
    };
    el<HTMLSelectElement>("timing-ui-style").value = state.timingUIStyle;
    const updateTimingStyle = () => {
      el<HTMLSelectElement>("timing-indicator-mode").disabled =
        state.timingUIStyle !== "circles";
      el<HTMLSelectElement>("curved-meter-placement").disabled =
        state.timingUIStyle !== "curved";
      el("timing-reading-help").textContent =
        state.timingUIStyle === "curved"
          ? "Hold a shot to expand the curved meter. Release the white fill edge inside green for PERFECT timing. Gold below the target shows charge. Perfect timing does not guarantee placement."
          : state.timingUIStyle === "circles"
            ? "Release when the cyan approach ring meets the white hit ring. Gold charge progress remains on the selected shot button. Contact mode uses a leader near an edge."
            : "Aim with the target icon. Release as the white marker enters green. Gold on the shot button shows charge; a small gold dot shows the modeled landing for a well-timed contact. Perfect timing does not guarantee placement.";
    };
    el<HTMLSelectElement>("timing-ui-style").onchange = (e) => {
      state.timingUIStyle = (e.target as HTMLSelectElement)
        .value as GameState["timingUIStyle"];
      updateTimingStyle();
    };
    updateTimingStyle();
    el<HTMLSelectElement>("curved-meter-placement").value =
      state.curvedMeterPlacement;
    el<HTMLSelectElement>("curved-meter-placement").onchange = (e) =>
      (state.curvedMeterPlacement = (e.target as HTMLSelectElement)
        .value as GameState["curvedMeterPlacement"]);
    el<HTMLSelectElement>("idle-reticle-style").value = state.idleReticleStyle;
    el<HTMLSelectElement>("idle-reticle-style").onchange = (e) =>
      (state.idleReticleStyle = (e.target as HTMLSelectElement)
        .value as GameState["idleReticleStyle"]);
    for (const [id, key, multiplier, suffix] of [
      ["reticle-opacity", "reticleOpacity", 0.01, "%"],
      ["reticle-offset-x", "reticleOffsetX", 1, ""],
      ["reticle-offset-y", "reticleOffsetY", 1, ""],
    ] as const) {
      el<HTMLInputElement>(id).value = String(state[key] / multiplier);
      el(id + "-value").textContent =
        `${Math.round(state[key] / multiplier)}${suffix}`;
      el<HTMLInputElement>(id).oninput = (e) => {
        const value = +(e.target as HTMLInputElement).value;
        state[key] = value * multiplier;
        el(id + "-value").textContent = `${value}${suffix}`;
      };
    }
    el<HTMLSelectElement>("timing-indicator-mode").value =
      state.timingIndicatorMode;
    el<HTMLInputElement>("timing-indicator-size").value = String(
      state.timingIndicatorSize * 100,
    );
    el("timing-indicator-size-value").textContent =
      `${Math.round(state.timingIndicatorSize * 100)}%`;
    el<HTMLSelectElement>("timing-indicator-mode").onchange = (e) => {
      state.timingIndicatorMode = (e.target as HTMLSelectElement)
        .value as GameState["timingIndicatorMode"];
    };
    el<HTMLInputElement>("timing-indicator-size").oninput = (e) => {
      const percent = +(e.target as HTMLInputElement).value;
      state.timingIndicatorSize = percent / 100;
      el("timing-indicator-size-value").textContent = `${percent}%`;
    };
    el<HTMLInputElement>("fov").oninput = (e) => {
      const n = +(e.target as HTMLInputElement).value;
      el("fov-value").textContent = n + "°";
      state.fov = n;
      this.onFov(n);
    };
    el<HTMLInputElement>("sensitivity").oninput = (e) => {
      const n = +(e.target as HTMLInputElement).value;
      state.sensitivity = 0.0017 * n;
      el("sensitivity-value").textContent = n.toFixed(1);
    };
    el<HTMLSelectElement>("quality").onchange = (e) => {
      state.quality = (e.target as HTMLSelectElement).value as
        "high" | "balanced";
      this.onQuality(state.quality);
    };
    el<HTMLInputElement>("fps-toggle").onchange = (e) => {
      state.showFps = (e.target as HTMLInputElement).checked;
      this.fps.hidden = !state.showFps;
    };
    el<HTMLInputElement>("motion-toggle").onchange = (e) => {
      state.reducedMotion = (e.target as HTMLInputElement).checked;
    };
    el<HTMLSelectElement>("difficulty").onchange = (e) =>
      this.onDifficulty((e.target as HTMLSelectElement).value as Difficulty);
    el<HTMLInputElement>("sound-toggle").onchange = (e) => {
      this.muted = !(e.target as HTMLInputElement).checked;
      this.onSound(this.muted);
    };
    el("new-match").onclick = () => {
      this.onNewMatch();
      this.notice(`New match. Press ${this.key("topspin")} to serve.`);
    };
    el("reset-view").onclick = () => {
      this.onReset();
      this.notice("Position and view reset.");
    };
  }
  setLocked(locked: boolean) {
    this.entry.hidden = locked;
    this.root.classList.toggle("is-playing", locked);
    if (locked) {
      const panel = this.root.querySelector<HTMLDialogElement>("#settings")!;
      if (panel.open) panel.close();
      this.root
        .querySelector("#settings-button")!
        .setAttribute("aria-expanded", "false");
    } else if (this.state.mode !== "preview") {
      this.enter.innerHTML = "RESUME MATCH <kbd>ENTER</kbd>";
      this.root.querySelector(".entry-title")!.textContent = "Match paused.";
      this.root.querySelector(".entry-subtitle")!.textContent =
        "The point resumes exactly where you left it.";
    }
  }
  updateMatch(match: Match) {
    const snapshot = [
      match.phase,
      match.practice,
      match.bestRally,
      ...match.score,
      ...match.games,
      match.server,
      match.rally,
      match.cleanRun,
      match.winner,
      match.pointText,
      match.lastHitter,
    ].join("|");
    if (snapshot === this.matchSnapshot) return;
    this.matchSnapshot = snapshot;
    const text = (id: string, value: string) => {
      this.root.querySelector<HTMLElement>("#" + id)!.textContent = value;
    };
    this.root.dataset.phase = match.phase;
    text("player-score", String(match.practice ? match.rally : match.score[0]));
    text(
      "opponent-score",
      String(match.practice ? match.bestRally : match.score[1]),
    );
    text(
      "game-label",
      match.practice
        ? "PRACTICE"
        : match.phase === "match"
          ? "FINAL"
          : "GAME " +
            (match.games[0] +
              match.games[1] +
              (match.phase === "game" ? 0 : 1)),
    );
    text(
      "sets-label",
      match.phase === "rally" && match.cleanRun >= 2
        ? `${match.cleanRun} CLEAN IN A ROW`
        : match.practice
          ? "CLICK · POSITION · PLACE"
          : `SETS ${match.games[0]}–${match.games[1]} · BEST OF 3`,
    );
    this.root.querySelector(
      ".competitor.blue > span:not(.serve-dot)",
    )!.textContent = match.practice ? "RALLY" : "YOU";
    this.root.querySelector(
      ".competitor.red > span:not(.serve-dot)",
    )!.textContent = match.practice ? "BEST" : "CPU";
    this.root
      .querySelector(".scoreboard")!
      .setAttribute(
        "aria-label",
        match.practice
          ? `Practice rally ${match.rally}, best ${match.bestRally}.`
          : `Score: You ${match.score[0]}, opponent ${match.score[1]}. Sets ${match.games[0]} to ${match.games[1]}.`,
      );
    this.root
      .querySelectorAll<HTMLElement>(".set-progress i")
      .forEach((pip, index) => {
        pip.className =
          index < match.games[0]
            ? "won-blue"
            : index < match.games[0] + match.games[1]
              ? "won-red"
              : "";
      });
    const server = this.root.querySelector<HTMLElement>(".serve-dot")!;
    server.classList.toggle("opponent-serve", match.server === 1);
    server.title = match.server === 0 ? "Your serve" : "Opponent's serve";
    this.root
      .querySelector(
        match.server === 0 ? ".competitor.blue" : ".competitor.red",
      )!
      .append(server);
    const serve = this.key("topspin");
    const labels = {
      ready: match.server === 0 ? `${serve} TO SERVE` : `${serve} TO RECEIVE`,
      toss: match.server === 0 ? "SERVING" : "OPPONENT SERVING",
      rally: `RALLY ${match.rally} · ${match.lastHitter === 1 ? "YOUR RETURN" : "OPPONENT'S RETURN"}`,
      point: match.pointText.startsWith("Let")
        ? "LET · SERVE AGAIN"
        : "NEXT POINT",
      game: `${serve} FOR NEXT GAME`,
      match: `${serve} FOR REMATCH`,
    };
    text("stance-title", labels[match.phase]);
    text(
      "stance-subtitle",
      match.phase === "rally"
        ? "Click to return · Hold for power · RMB to defend"
        : match.phase === "ready"
          ? `Press ${serve} for a timed serve`
          : match.phase === "game" || match.phase === "match"
            ? `Best rally: ${match.bestRally} returns`
            : `Hold shot key, release to hit · ${this.key("focus")} arms Focus`,
    );
    const callout = this.root.querySelector<HTMLElement>("#point-callout")!;
    callout.hidden = !["point", "game", "match"].includes(match.phase);
    if (!callout.hidden) {
      const who = match.winner === 0 ? "YOU" : "OPPONENT";
      text(
        "point-title",
        match.pointText.startsWith("Let")
          ? "LET"
          : match.phase === "match"
            ? match.winner === 0
              ? "YOU WIN THE MATCH"
              : "OPPONENT WINS THE MATCH"
            : match.phase === "game"
              ? `${who} WIN${match.winner === 0 ? "" : "S"} THE GAME`
              : match.winner === 0
                ? "YOUR POINT"
                : "OPPONENT'S POINT",
      );
      text(
        "point-detail",
        match.phase === "match"
          ? `Sets ${match.games[0]}–${match.games[1]} · ${serve} for rematch`
          : match.phase === "game"
            ? `${serve} for the next game`
            : [
                match.pointText,
                match.rally >= 2 ? `${match.rally}-return rally` : "",
                match.bestCleanRun >= 2
                  ? `${match.bestCleanRun} clean in a row`
                  : "",
              ]
                .filter(Boolean)
                .join(" · "),
      );
      callout.classList.toggle(
        "opponent-point",
        match.winner === 1 && !match.pointText.startsWith("Let"),
      );
    }
  }
  toggleSound() {
    this.muted = !this.muted;
    this.root.querySelector<HTMLInputElement>("#sound-toggle")!.checked =
      !this.muted;
    this.onSound(this.muted);
    this.saveSettings();
  }
  toggleFps() {
    this.state.showFps = !this.state.showFps;
    this.fps.hidden = !this.state.showFps;
    this.root.querySelector<HTMLInputElement>("#fps-toggle")!.checked =
      this.state.showFps;
    this.saveSettings();
  }
  toggleHelp() {
    this.root.querySelector<HTMLButtonElement>("#settings-button")!.click();
  }
  setFps(fps: number) {
    this.fps.textContent = `${fps} FPS`;
  }
  setStroke(name: string) {
    this.status.textContent = name;
  }
  notice(text: string) {
    const n = this.root.querySelector<HTMLElement>("#notice")!;
    n.textContent = text;
    n.classList.toggle("visible", !!text);
    setTimeout(() => n.classList.remove("visible"), 3000);
  }
  showError(message: string) {
    this.entry.innerHTML = "";
    const p = document.createElement("p");
    p.textContent = message;
    this.entry.append(p);
  }
}
