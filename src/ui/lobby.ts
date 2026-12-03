import "./lobby.css";
import { APP_VERSION } from "../core/version";
import {
  loadBindings,
  keyName,
  bindingStorageKey,
  type Action,
} from "../player/bindings";
import { loadProgress, DAILY_GOAL, PROGRESS_KEY } from "../player/progress";
const app = document.querySelector<HTMLElement>("#app")!;
document.documentElement.classList.add("lobby-page");
app.removeAttribute("aria-label");
const navigation = [
  ["/", "Play"],
  ["/party", "Play a friend"],
  ["/profile", "Your progress"],
  ["/how-to-play", "How to play"],
  ["/controls", "Controls"],
  ["/changelog", "What’s new"],
];
app.innerHTML = `<header class="site-header"><button class="nav-toggle" aria-label="Toggle navigation" aria-controls="site-sidebar" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button><a href="/" class="site-brand" aria-label="IsoPong home"><span class="brand-ball" aria-hidden="true"></span>iso<span>pong</span></a><span class="header-divider"></span><span class="header-link">Table tennis, in your browser</span><div class="header-actions"><a href="/controls">Controls</a><a class="outline-link" href="/party">Play a friend</a></div></header>
<aside id="site-sidebar" class="site-sidebar"><nav aria-label="IsoPong pages"><section><h2>At the table</h2>${navigation.map(([path, label]) => `<a href="${path}" data-route="${path}">${label}</a>`).join("")}</section></nav><div class="sidebar-footer">IsoPong ${APP_VERSION}<span>Made for the next rally.</span></div></aside>
<div class="lobby-layout"><main class="lobby-content" id="page-content" tabindex="-1"></main><aside class="community-rail" id="progress-rail" aria-label="Personal rally goal"></aside></div>`;
const content = app.querySelector<HTMLElement>("#page-content")!;
const sidebar = app.querySelector<HTMLElement>("#site-sidebar")!;
const toggle = app.querySelector<HTMLButtonElement>(".nav-toggle")!;
toggle.onclick = () => {
  const open = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(open));
  sidebar.classList.toggle("open", open);
};
function homepage() {
  const p = loadProgress();
  return `<div class="page-top"><h1 class="home-title">ISOPONG</h1></div><p class="home-subtitle">A good rally is worth another game.</p>
<section class="play-card" aria-labelledby="play-title"><div class="court-art" aria-hidden="true"><div class="court-lines"></div><div class="table-shadow"></div><div class="mini-table"><div class="table-center"></div><div class="table-net"></div></div><div class="court-paddle paddle-near"></div><div class="court-paddle paddle-far"></div><div class="court-ball"></div><span class="court-wordmark">ISOPONG CLUB</span></div>
<div class="play-card-body"><div><h2 id="play-title">Play your next match.</h2><p>No account. No download. Just you and the table.</p></div><div class="quick-start"><label for="start-level"><span>Opponent</span><select id="start-level"><option value="beginner">Beginner · relaxed</option><option value="club">Club · a step up</option><option value="expert">Expert · a challenge</option></select></label><label for="start-view"><span>View</span><select id="start-view"><option value="2d">2D full court</option><option value="3d">3D first person</option></select></label><a class="primary-link" id="start-match" href="/play/2d?difficulty=beginner">Play match</a></div></div></section>
<section class="welcome-card"><div><h2>${p.tutorial ? "Keep your touch sharp." : "First time at the table?"}</h2><p>${p.tutorial ? "Warm up with repeatable feeds, then take on the CPU." : "Start with quick clicks. Learn timing in a pressure-free rally."}</p></div><a class="outline-link" href="/play/2d?learn=1">${p.tutorial ? "Warm up" : "Learn by playing"}</a></section>
<section class="home-section friend-row"><div><h2>A real opponent. A better rivalry.</h2><p>Find another player, or send a private link to a friend. Both players choose Ready before the match starts.</p></div><a class="primary-link" href="/party?quick=1">Find an opponent</a><a class="text-link" href="/party?create=1">Challenge a friend</a><a class="text-link" href="/party">Join a table</a></section>
<section class="home-section practice-row"><h2>Stay for one more rally.</h2><p>Today’s goal: ${DAILY_GOAL} consecutive returns. Your best today: <strong>${p.daily.best}</strong>. ${p.daily.best >= DAILY_GOAL ? "Goal complete. Can you beat your best?" : "Build consistency in practice, solo matches, or a private table."}</p><a class="outline-link" href="/play/2d?practice=1">Start practice</a><a class="text-link" href="/profile">Your progress</a></section><p class="desktop-note">Mouse and keyboard required. Progress stays in this browser; no account is needed.</p>`;
}
function profile() {
  const p = loadProgress();
  const rows = p.history
    .map(
      (r) =>
        `<tr><td>${new Date(r.at).toLocaleDateString()}</td><td>${r.mode === "friend" ? "Friend" : r.mode === "online" ? "Online opponent" : r.opponent + " CPU"}</td><td>${r.won ? "Won" : "Lost"} ${r.games[0]}–${r.games[1]}</td><td>${r.bestRally}</td></tr>`,
    )
    .join("");
  return `<h1>Your progress</h1><p class="home-subtitle">Saved on this device. Recent matches are not a global ranking.</p><dl class="progress-summary"><div><dt>Personal best rally</dt><dd>${p.bestRally} returns</dd></div><div><dt>Today’s goal</dt><dd>${Math.min(DAILY_GOAL, p.daily.best)} / ${DAILY_GOAL}</dd></div><div><dt>Recent wins</dt><dd>${p.history.filter((r) => r.won).length} / ${p.history.length}</dd></div></dl><section class="home-section"><h2>Last 20 completed matches</h2>${rows ? `<div class="history-scroll"><table class="match-history"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th>Best rally</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p>Your first completed match will appear here. Practice rallies count toward your personal best.</p><a class="primary-link" href="/play/2d?difficulty=beginner">Play Beginner</a>'}</section>`;
}
function controls() {
  const b = loadBindings();
  const keys = (...actions: Action[]) =>
    actions.map((a) => keyName(b[a])).join(" / ");
  return `<h1>Controls</h1><p class="home-subtitle">Start with quick-click returns. Add power and variety when you’re ready.</p><div class="control-table">${[
    ["Mouse", "Place your landing target"],
    ["Left click", "Quick return; hold and release for a charged stroke"],
    [keys("topspin"), "Serve / charge topspin; release to hit"],
    [
      keys("smash", "chop", "drop", "block", "lob"),
      "Smash / chop / drop / block / lob; hold any shot key to charge",
    ],
    [keys("aimUp", "aimDown", "aimLeft", "aimRight"), "Aim with the keyboard"],
    [
      keys("spinTop", "spinLeft", "spinBack", "spinRight"),
      "Add directional spin; movement depends on your footwork mode",
    ],
    [keys("focus"), "Arm Focus after the opponent hits (solo only)"],
    ["Esc", "Pause solo; open options in a private match"],
    [keys("mute"), "Toggle sound"],
  ]
    .map(([k, v]) => `<div><kbd>${k}</kbd><span>${v}</span></div>`)
    .join(
      "",
    )}</div><p class="desktop-note">Customize keys and target appearance in Settings. Private games share your shot bindings.</p>`;
}
function learn() {
  return `<h1>A good first rally.</h1><p class="home-subtitle">Three things to learn. Everything else can wait.</p><div class="learn-list"><section><h2>Serve, then click to return</h2><p>Use your topspin key to serve. A quick left click returns an incoming ball without charging. Assisted footwork moves you toward the ball.</p></section><section><h2>Aim before you release</h2><p>Move your landing target with the mouse or arrow keys. Hold a shot key to prepare, then release when the timing marker reaches green. Charging starts preparation; it doesn’t hit the ball.</p></section><section><h2>Find your rhythm</h2><p>Start with topspin. Block fast balls, chop to slow the rally, and smash high balls. Try other strokes once you can return consistently.</p></section></div><a class="primary-link" href="/play/2d?learn=1">Learn by playing</a><a class="text-link" href="/controls">All controls</a>`;
}
function render() {
  const path = location.pathname.replace(/\/$/, "") || "/";
  const title = navigation.find(([p]) => p === path)?.[1] ?? "Page unavailable";
  content.innerHTML =
    path === "/"
      ? homepage()
      : path === "/profile"
        ? profile()
        : path === "/controls"
          ? controls()
          : path === "/how-to-play"
            ? learn()
            : path === "/changelog"
              ? `<h1>What’s new</h1><p class="home-subtitle">IsoPong ${APP_VERSION}</p><div class="learn-list"><section><h2>A quicker way into a good rally</h2><p>Choose difficulty before playing, learn through a guided practice rally, keep personal progress, and replay or share your result.</p></section><section><h2>A quieter court</h2><p>Short acoustic contact sounds, stable camera, and purposeful stroke motion.</p></section><section><h2>Bring a friend</h2><p>Paste a code or invite link, reconnect to an interrupted table, and rematch after a game.</p></section></div>`
              : '<h1>This page isn’t available.</h1><p class="home-subtitle">The playable game is right here.</p><a class="primary-link" href="/">Back to play</a>';
  const p = loadProgress();
  app.querySelector("#progress-rail")!.innerHTML =
    `<section class="goal-rail"><h2>Today’s rally goal</h2><p>Keep ${DAILY_GOAL} returns in play.</p><strong>${Math.min(DAILY_GOAL, p.daily.best)} / ${DAILY_GOAL}</strong><progress value="${Math.min(DAILY_GOAL, p.daily.best)}" max="${DAILY_GOAL}" aria-label="Today’s rally goal"></progress><p>${p.daily.best >= DAILY_GOAL ? "Done. Now beat your personal best." : "A little consistency, one return at a time."}</p><a class="outline-link" href="/play/2d?practice=1">Practice</a></section><section class="goal-rail"><h2>Your best rally</h2><strong>${p.bestRally}</strong><p>Returns, saved in this browser.</p><a class="text-link" href="/profile">View progress</a></section>`;
  const level = content.querySelector<HTMLSelectElement>("#start-level"),
    view = content.querySelector<HTMLSelectElement>("#start-view");
  if (level && view) {
    const update = () => {
      content.querySelector<HTMLAnchorElement>("#start-match")!.href =
        `/play/${view.value}?difficulty=${level.value}`;
    };
    level.onchange = view.onchange = update;
  }
  for (const link of app.querySelectorAll<HTMLAnchorElement>("[data-route]")) {
    if (link.dataset.route === path) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = `${title} · IsoPong`;
  sidebar.classList.remove("open");
  toggle.setAttribute("aria-expanded", "false");
}
app.addEventListener("click", (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>("a");
  if (
    !link ||
    e.defaultPrevented ||
    (e as MouseEvent).button !== 0 ||
    (e as MouseEvent).ctrlKey ||
    (e as MouseEvent).metaKey ||
    (e as MouseEvent).shiftKey ||
    (e as MouseEvent).altKey ||
    link.origin !== location.origin ||
    link.pathname.startsWith("/play/") ||
    link.pathname.startsWith("/party")
  )
    return;
  e.preventDefault();
  history.pushState(null, "", link.href);
  render();
  scrollTo(0, 0);
  content.focus({ preventScroll: true });
});
addEventListener("popstate", render);
addEventListener("storage", (e) => {
  if (e.key === bindingStorageKey || e.key === PROGRESS_KEY) render();
});
render();
