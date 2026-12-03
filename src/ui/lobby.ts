import "./lobby.css";
import {
  loadBindings,
  keyName,
  bindingStorageKey,
  type Action,
} from "../player/bindings";

type Page = {
  path: string;
  label: string;
  title: string;
  description: string;
  items: string[];
};
const page = (
  path: string,
  label: string,
  description: string,
  items: string[] = [],
  title = label,
): Page => ({ path, label, title, description, items });
export const groups = [
  {
    label: "Play",
    pages: [
      page("/", "Play", "", []),
      page("/play/2d", "Play in 2D", "", []),
      page("/play/3d", "Play in 3D", "", []),
      page(
        "/party",
        "Party",
        "A place to set up a private game with friends.",
        ["Create a party", "Join with a code"],
      ),
      page("/park", "Park", "Drop into a shared table tennis space.", [
        "Open tables",
        "Players in the park",
      ]),
      page(
        "/career",
        "YourCareer",
        "Your journey from the first serve to the club championship.",
        ["Career progress", "Next opponent"],
      ),
    ],
  },
  {
    label: "Updates",
    pages: [
      page(
        "/changelog",
        "What's New",
        "Follow the latest additions to IsoPong.",
        ["Homepage & navigation", "Movement, spin & developer controls"],
      ),
    ],
  },
  {
    label: "Contest",
    pages: [
      page(
        "/tiktok-challenge",
        "TikTok Challenge",
        "A home for rally highlights and community challenges.",
        ["Challenge details", "Community submissions"],
      ),
    ],
  },
  {
    label: "Compete",
    pages: [
      page("/rankings", "Rankings", "The home of the IsoPong ladder.", [
        "Player rankings",
        "Season standings",
      ]),
      page("/epv", "EPV", "Explore expected point value and shot decisions.", [
        "Shot value",
        "Court positions",
      ]),
      page(
        "/tournaments",
        "Tournaments",
        "Find upcoming competitions and follow the bracket.",
        ["Upcoming tournaments", "Results"],
      ),
    ],
  },
  {
    label: "You",
    pages: [
      page("/profile", "Profile", "Your player identity and match history.", [
        "Player details",
        "Recent matches",
      ]),
      page("/loadout", "Loadout", "Make your player and equipment your own.", [
        "Player",
        "Paddle",
      ]),
      page(
        "/shop",
        "Shop",
        "A place for future player and equipment cosmetics.",
        ["Player styles", "Paddle styles"],
      ),
      page(
        "/shot-maker",
        "Shot Maker",
        "A workspace for creating signature table tennis shots.",
        ["Shot editor", "Saved shots"],
      ),
    ],
  },
  {
    label: "Community",
    pages: [
      page("/city", "City", "Explore the world around the tables.", [
        "Places",
        "Community spaces",
      ]),
      page("/clans", "Clans", "Find a club and play together.", [
        "Find a clan",
        "Your clan",
      ]),
      page(
        "/forum",
        "Forum",
        "Talk tactics, share feedback, and meet other players.",
        ["General discussion", "Feedback & ideas"],
      ),
    ],
  },
  {
    label: "Learn",
    pages: [
      page("/how-to-play", "How to Play", "Get comfortable at the table.", [
        "Serve the first point",
        "Aim, prepare & release",
        "Add movement and spin",
      ]),
      page(
        "/controls",
        "Controls",
        "Your starting controls. Customize bindings from the in-game Settings menu.",
        ["Movement & spin", "Shot selection", "Focus & camera"],
      ),
    ],
  },
  {
    label: "More",
    pages: [
      page("/camera", "Camera", "Explore the two ways to see the court.", [
        "2D full court",
        "3D first person",
      ]),
      page("/sounds", "Sounds", "A space for the sounds of IsoPong.", [
        "Paddle contact",
        "Court atmosphere",
      ]),
      page(
        "/skin-maker",
        "Skin Maker",
        "A canvas for creating your own player styles.",
        ["Skin editor", "Your designs"],
      ),
      page(
        "/skin-contest",
        "Skin Contest",
        "Community design competitions will live here.",
        ["Current contest", "Past winners"],
      ),
      page(
        "/skin-ideas",
        "Skin Ideas",
        "Collect ideas for future player styles.",
        ["Community ideas", "Your ideas"],
      ),
      page(
        "/skin-vote",
        "Skin Vote",
        "Help choose the community's favorite designs.",
        ["Design shortlist", "Voting results"],
      ),
      page(
        "/footwork-beta",
        "Footwork Beta",
        "A space to experiment with movement and positioning.",
        ["Movement drills", "Experimental settings"],
      ),
      page(
        "/physics-lab",
        "Physics Lab",
        "Explore timing, spin, and ball flight.",
        ["Timing window", "Spin curvature", "Air resistance"],
      ),
    ],
  },
];
const pages = groups.flatMap((group) => group.pages);
const app = document.querySelector<HTMLElement>("#app")!;
document.documentElement.classList.add("lobby-page");
app.removeAttribute("aria-label");
const marks: Record<string, string> = {
  Play: "▷",
  Party: "♧",
  Park: "⊞",
  YourCareer: "◇",
  "What's New": "◷",
  Rankings: "▥",
  EPV: "⌁",
  Tournaments: "♜",
  Profile: "◉",
  Loadout: "▧",
  Shop: "▱",
  "Shot Maker": "⌁",
  City: "⊞",
  Clans: "♧",
  Forum: "☷",
  "How to Play": "▤",
  Controls: "⌘",
};
function navLink(p: Page) {
  return `<a href="${p.path}" data-route="${p.path}" ${p.path === "/" ? 'class="nav-play"' : ""}><span class="nav-mark" aria-hidden="true">${marks[p.label] || "·"}</span>${p.path === "/play/2d" ? "2D" : p.path === "/play/3d" ? "3D" : p.label}</a>`;
}
app.innerHTML = `
  <header class="site-header">
    <button class="nav-toggle" aria-label="Toggle navigation" aria-controls="site-sidebar" aria-expanded="false">☰</button>
    <a href="/" class="site-brand" aria-label="IsoPong home"><span class="brand-ball" aria-hidden="true"></span>iso<span>pong</span></a>
    <span class="header-divider"></span><a href="/" class="header-link">Table tennis</a>
    <div class="header-actions"><a href="/controls">Controls</a><a class="outline-link" href="/profile">Your profile</a></div>
  </header>
  <aside id="site-sidebar" class="site-sidebar"><nav aria-label="IsoPong pages">
    ${groups.map((group) => `<section><h2>${group.label}</h2>${group.pages.map(navLink).join("")}</section>`).join("")}
  </nav><div class="sidebar-footer">IsoPong <span>Made for the next rally.</span></div></aside>
  <div class="lobby-layout"><main class="lobby-content" id="page-content" tabindex="-1"></main>
  <aside class="community-rail" aria-label="Community">
    <div class="rail-tabs"><a href="/tournaments" class="rail-selected">Tournaments</a><a href="/clans">Clubs</a></div>
    <div class="rail-empty"><span class="rail-court" aria-hidden="true">♜</span><h2>The next bracket starts here.</h2><p>Future tournaments will appear in this space.</p><a class="text-link" href="/tournaments">View tournaments</a></div>
    <section class="rail-lobby"><h2>Lobby</h2><div class="chat-empty"><span class="chat-outline" aria-hidden="true"></span><p>A place for the table tennis community.</p><span>Chat is coming later.</span></div><a class="outline-link rail-profile" href="/profile">Your player profile</a></section>
  </aside></div>`;
const content = app.querySelector<HTMLElement>("#page-content")!;
const sidebar = app.querySelector<HTMLElement>("#site-sidebar")!;
const navToggle = app.querySelector<HTMLButtonElement>(".nav-toggle")!;
navToggle.onclick = () => {
  const open = navToggle.getAttribute("aria-expanded") !== "true";
  navToggle.setAttribute("aria-expanded", String(open));
  sidebar.classList.toggle("open", open);
};
function homepage() {
  return `<div class="page-top"><div><p class="eyebrow">Browser table tennis</p><h1 class="home-title">ISOPONG</h1></div><div class="view-switch" aria-label="Choose game view"><a href="/play/2d" class="selected">2D</a><a href="/play/3d">3D</a></div></div>
    <p class="home-subtitle">One table. Every angle. Your next rally.</p>
    <section class="play-card" aria-labelledby="play-title"><div class="court-art" aria-hidden="true"><div class="court-lines"></div><div class="table-shadow"></div><div class="mini-table"><div class="table-center"></div><div class="table-net"></div></div><div class="court-paddle paddle-near"></div><div class="court-paddle paddle-far"></div><div class="court-ball"></div><span class="court-wordmark">ISOPONG CLUB</span></div>
      <div class="play-card-body"><div><h2 id="play-title">Meet you at the table.</h2><p>Pick your view and play against the computer.</p></div><a class="primary-link" href="/play/2d">Play in 2D</a><a class="secondary-play" href="/play/3d">Play in 3D</a></div></section>
    <section class="welcome-card"><div class="welcome-mark" aria-hidden="true">?</div><div><h2>New to IsoPong?</h2><p>Aim your shot, hold to prepare, then release in the green.</p></div><a class="outline-link" href="/how-to-play">Learn to play</a></section>
    <section class="home-section"><div class="section-heading"><h2>Find your game</h2><span>More ways to play</span></div><div class="mode-grid">
      ${[
        [
          "/party?create=1",
          "Challenge a friend",
          "Share a private table.",
          "♧",
        ],
        ["/park", "Park", "Find a table. Stay for a rally.", "⊞"],
        ["/career", "YourCareer", "Every player starts somewhere.", "◇"],
      ]
        .map(
          ([url, title, copy, icon]) =>
            `<a href="${url}" class="mode-card"><span aria-hidden="true">${icon}</span><h3>${title}</h3><p>${copy}</p><small>${url.startsWith("/party") ? "Create or join" : "Coming soon"}</small></a>`,
        )
        .join("")}
    </div></section>
    <section class="home-section update-row"><div><p class="eyebrow">From the club</p><h2>A new home for IsoPong.</h2><p>2D and 3D play, shared movement and spin, and developer tuning are ready to try.</p></div><a class="text-link" href="/changelog">What's new</a></section>`;
}
function shell(p: Page) {
  let detail = `<div class="shell-sections">${p.items.map((item) => `<section><h2>${item}</h2><div class="section-placeholder" aria-hidden="true"><i></i><i></i></div></section>`).join("")}</div>`;
  if (p.path === "/controls") {
    const bindings = loadBindings();
    const keys = (...actions: Action[]) =>
      actions.map((action) => keyName(bindings[action])).join(" / ");
    detail = `<div class="control-table">${[
      [
        keys("spinTop", "spinLeft", "spinBack", "spinRight"),
        "Move and add top / left / back / right spin",
      ],
      [
        "Mouse / " + keys("aimUp", "aimDown", "aimLeft", "aimRight"),
        "Aim your landing point",
      ],
      [keys("topspin"), "Serve / prepare topspin"],
      [
        keys("smash", "chop", "drop", "block", "lob"),
        "Smash / chop / drop / block / lob",
      ],
      [keys("focus"), "Arm Focus"],
      ["Esc", "Pause"],
      [keys("settings"), "Settings and keybinds"],
      [keys("mute"), "Toggle sound"],
    ]
      .map(
        ([key, action]) => `<div><kbd>${key}</kbd><span>${action}</span></div>`,
      )
      .join("")}</div>`;
  }
  if (p.path === "/how-to-play")
    detail = `<div class="learn-list"><section><h2>Start the point</h2><p>Press Space to serve. Use the mouse or arrow keys to place your landing target.</p></section><section><h2>Time your return</h2><p>Hold a shot key to prepare. Release as the timing meter enters the green window.</p></section><section><h2>Put spin on it</h2><p>Move with WASD as you release. W + A produces top-left spin. The target shows your intended spin.</p></section></div>`;
  if (p.path === "/changelog")
    detail =
      '<section class="release-note"><span>Latest update</span><h2>A home for every part of the game</h2><p>A new lobby and navigation, with foundations for competition, community, and customization.</p><ul><li>Playable 2D and 3D table tennis</li><li>Combined movement and directional spin</li><li>Custom keybinds and developer controls</li></ul></section>';
  const lab = p.path === "/physics-lab" || p.path === "/footwork-beta";
  return `<a class="back-link" href="/">Back to play</a><header class="shell-header"><p class="eyebrow">${groups.find((g) => g.pages.includes(p))?.label || "IsoPong"}</p><h1>${p.title}</h1><p>${p.description}</p></header>
    ${!["/controls", "/how-to-play", "/changelog"].includes(p.path) ? '<div class="shell-notice"><span class="notice-dot"></span>Coming soon <span>This page is ready to grow.</span></div>' : ""}${detail}
    ${lab ? '<div class="lab-note"><p>Try the existing tuning tools in <strong>Settings → Developer</strong> while playing.</p><a class="primary-link" href="/play/2d">Open the game</a></div>' : ""}
    ${p.path === "/camera" ? '<div class="camera-options"><a class="outline-link" href="/play/2d">Try 2D court</a><a class="outline-link" href="/play/3d">Try 3D first person</a></div>' : ""}`;
}
function render() {
  const path = location.pathname.replace(/\/$/, "") || "/";
  const selected = pages.find((p) => p.path === path);
  content.innerHTML =
    path === "/"
      ? homepage()
      : selected
        ? shell(selected)
        : '<h1>Page not found</h1><p>This part of the club is still taking shape.</p><a class="primary-link" href="/">Back to play</a>';
  for (const link of app.querySelectorAll<HTMLAnchorElement>("[data-route]")) {
    if (link.dataset.route === path) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = `${path === "/" ? "Play" : selected?.title || "Page not found"} · IsoPong`;
  sidebar.classList.remove("open");
  navToggle.setAttribute("aria-expanded", "false");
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
    link.origin !== location.origin ||
    link.pathname.startsWith("/play/") ||
    link.pathname === "/party"
  )
    return;
  e.preventDefault();
  history.pushState(null, "", link.href);
  render();
  scrollTo(0, 0);
  content.focus({ preventScroll: true });
});
addEventListener("popstate", render);
render();

addEventListener("storage", (event) => {
  if (event.key === bindingStorageKey && location.pathname === "/controls")
    render();
});
