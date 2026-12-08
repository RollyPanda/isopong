import { parseInvite } from "./invite";
import {
  contactTotals,
  loadProgress,
  saveProgress,
  recordBest,
  recordResult,
  resultText,
  type Result,
} from "../player/progress";
import "./party.css";
import { ConnectionHealth, NETWORK } from "./network";
import { GameAudio } from "../game/audio";
import { loadBindings, keyName } from "../player/bindings";
import { createKeybindMenu } from "../ui/keybind-menu";
import { ringArc, targetTimingGeometry } from "../ui/target-timing-model";
import { readSpin } from "../game/directional-spin";
import { SHOT_TUNING, type ShotRecipe } from "../game/balance";
import type { Side } from "../game/match";
import {
  VERSION,
  INPUT_LEAD,
  recipes,
  type Action,
  type Snapshot,
  type RoomState,
} from "./protocol";
import type { createCourt } from "./view";

document.title = "Online play · IsoPong";
const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `<main class="party"><div id="court" hidden></div>
<header><a href="/" class="wordmark">ISOPONG</a><span>Online table</span><small id="connection" role="status">Not connected</small><a href="/" id="lobby">Lobby ↗</a></header>
<section id="room-panel"><div class="table-art" aria-hidden="true"><i></i><b></b></div>
<h1 id="title">Play a friend.</h1><p id="detail">Find an opponent or invite a friend. Best of three; first to 11, win by two.</p>
<div id="entry"><button class="gold" id="quick">Find an opponent</button><button id="create">Challenge a friend</button><form id="join"><label for="code">Party code or invite link</label><div><input id="code" maxlength="300" placeholder="Paste a code or invite link" autocomplete="off" autocapitalize="characters" required><button>Join</button></div></form></div>
<div id="invitation" hidden><div class="code-row"><strong id="room-code"></strong><button id="copy">Copy invite link</button><button id="share" hidden>Share</button></div><label class="invite-url-label" for="invite-url">Your invite link</label><input id="invite-url" readonly aria-label="Your invite link"><p class="invite-help">Send this link to one friend. Keep this tab open while they join.</p><div class="seats"><span id="seat0"></span><span id="seat1"></span></div></div>
<p id="queue-status" role="status" hidden></p><div id="preferences"><label>Camera <select id="camera"><option value="2d">2D court</option><option value="3d">3D first person</option></select></label><button id="sound" type="button"></button></div>
<details id="customize"><summary>Controls & target</summary><p>Shared with solo play. Online matches use Option A timing; Focus and solo-only shortcuts are unavailable.</p>
<label for="target-icon">Target icon</label><select id="target-icon"><option value="crosshair">Small crosshair</option><option value="dot">Minimal dot</option><option value="diamond">Diamond</option><option value="ring">Open ring</option></select>
<label for="target-size">Target size <output id="target-size-value">100%</output></label><input id="target-size" type="range" min="50" max="200" step="5" value="100">
<div id="keybinds"></div></details>
<div id="actions"><button id="leave" hidden>Leave table</button><button id="new-table" hidden>New table</button><button id="ready" hidden class="gold">Ready to play</button><button id="cancel" hidden>Cancel invitation</button><button id="retry" hidden>Reconnect</button></div>
<section id="friend-result" hidden aria-label="Match summary"><h2>Match summary</h2><p id="friend-stats"></p><button id="share-result" type="button">Share result</button><a href="/profile">Your progress</a></section><p id="notice" role="status"></p><a class="solo-fallback" href="/play/2d?difficulty=beginner">Play the CPU instead</a></section>
<div id="match-hud" hidden><div class="score"><span>You <b id="mine">0</b></span><small><span id="games">Games 0–0</span><span id="rally-count"></span></small><span><b id="theirs">0</b> Opponent</span></div>
<div class="bottom"><strong id="prompt"></strong><small id="spin"></small><div id="shots"></div></div>
<div id="online-target" aria-hidden="true"><svg viewBox="0 0 140 140" fill="none"><g class="timing-ring"><circle class="outline" cx="70" cy="70" r="50"/><circle class="track" cx="70" cy="70" r="50"/><path class="green"/><path class="marker" d="M113 70h16"/></g><path class="icon crosshair" d="M60 70h7m6 0h7M70 60v7m0 6v7"/><circle class="icon dot" cx="70" cy="70" r="3"/><path class="icon diamond" d="M70 61l9 9-9 9-9-9z"/><circle class="icon ring" cx="70" cy="70" r="7"/></svg></div>
<button id="options">Options</button></div></main>`;
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const text = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value;
};
const hidden = (id: string, value: boolean) => {
  el(id).hidden = value;
};
const health = new ConnectionHealth();
let lastFrameAt = 0;
const binds = loadBindings(),
  audio = new GameAudio(),
  keys = new Set<string>();
const camera = el<HTMLSelectElement>("camera"),
  codeInput = el<HTMLInputElement>("code");
let reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
try {
  const prefs = JSON.parse(localStorage.getItem("rally.settings.v1") ?? "{}");
  reduced = prefs["motion-toggle"] ?? reduced;
  audio.muted = prefs["sound-toggle"] === false;
  camera.value = localStorage.getItem("party.camera") || "2d";
} catch {}
function soundLabel() {
  text("sound", audio.muted ? "Sound off" : "Sound on");
}
soundLabel();
el("sound").onclick = () => {
  audio.muted = !audio.muted;
  audio.unlock();
  soundLabel();
};
const targetIcon = el<HTMLSelectElement>("target-icon"),
  targetSize = el<HTMLInputElement>("target-size");
let targetScale = 1;
try {
  const preferences = JSON.parse(
    localStorage.getItem("rally.settings.v1") ?? "{}",
  );
  if (
    ["crosshair", "dot", "diamond", "ring"].includes(
      preferences["idle-reticle-style"],
    )
  )
    targetIcon.value = preferences["idle-reticle-style"];
  const size = Number(preferences["timing-indicator-size"]);
  if (Number.isFinite(size) && size >= 50 && size <= 200)
    targetSize.value = String(size);
} catch {}
function updateTarget(save = false) {
  targetScale = Number(targetSize.value) / 100;
  text("target-size-value", targetSize.value + "%");
  if (save)
    try {
      const previous = JSON.parse(
        localStorage.getItem("rally.settings.v1") ?? "{}",
      );
      localStorage.setItem(
        "rally.settings.v1",
        JSON.stringify({
          ...previous,
          "idle-reticle-style": targetIcon.value,
          "timing-indicator-size": targetSize.value,
        }),
      );
    } catch {}
}
targetIcon.onchange = () => updateTarget(true);
targetSize.oninput = () => updateTarget();
targetSize.onchange = () => updateTarget(true);
updateTarget();
const shots = el("shots");
for (const recipe of recipes) {
  const button = document.createElement("button");
  button.dataset.recipe = recipe;
  button.innerHTML = `<kbd>${keyName(binds[recipe])}</kbd> ${recipe}`;
  shots.append(button);
}
createKeybindMenu(el("keybinds"), binds, () => {
  for (const button of shots.querySelectorAll<HTMLButtonElement>(
    "[data-recipe]",
  ))
    button.querySelector("kbd")!.textContent = keyName(
      binds[button.dataset.recipe as ShotRecipe],
    );
});
let code = location.pathname.split("/")[2]?.toUpperCase() ?? "",
  seat: Side = 0;
let socket: WebSocket | null = null,
  room: RoomState | null = null,
  frame: Snapshot | null = null,
  generation = 0;
let running = false,
  terminal = false,
  busy = false,
  options = false,
  retries = 0;
let renderer: ReturnType<typeof createCourt> | undefined,
  loading: Promise<void> | undefined;
let lastEvent = 0,
  sequence = 0,
  offset = 0,
  bestRTT = Infinity,
  synced = false;
let yaw = 0,
  pitch = -0.42,
  held: ShotRecipe | null = null,
  began = 0,
  lastShot: ShotRecipe = "topspin",
  feedback = "",
  feedbackUntil = 0;
let retryTimer = 0;
let matchReturns = 0,
  matchPerfect = 0,
  matchBest = 0;
let latestResult: Result | null = null;
const inviteInput = el<HTMLInputElement>("invite-url");
inviteInput.onclick = () => inviteInput.select();
el("share-result").onclick = async () => {
  if (!latestResult) return;
  try {
    const text = resultText(latestResult);
    if (navigator.share)
      await navigator.share({ title: "IsoPong result", text });
    else {
      await navigator.clipboard.writeText(text);
      notify("Result copied.");
    }
  } catch {
    notify("Sharing unavailable. Your result is saved in Progress.");
  }
};
const serverNow = () => performance.now() + offset;
function send(data: Record<string, unknown>) {
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify({ v: VERSION, ...data }));
}
function notify(msg: string) {
  text("notice", msg);
}
function seatKey() {
  return "party.seat." + code;
}
function token() {
  try {
    return sessionStorage.getItem(seatKey());
  } catch {
    return null;
  }
}
function remember(value: string | null) {
  try {
    if (value) sessionStorage.setItem(seatKey(), value);
    else sessionStorage.removeItem(seatKey());
  } catch {}
}
function inviteUrl() {
  return location.origin + "/party/" + code;
}
async function copyInvite() {
  try {
    await navigator.clipboard.writeText(inviteUrl());
    notify("Invite link copied.");
  } catch {
    notify(inviteUrl());
  }
}
el("copy").onclick = copyInvite;
el("share").onclick = () => {
  void navigator
    .share({ title: "Play IsoPong", url: inviteUrl() })
    .catch(() => {});
};
function update() {
  const inPlay = room?.status === "playing",
    onCourt = (inPlay && !options) === true;
  running = onCourt && !busy && socket?.readyState === WebSocket.OPEN;
  hidden("room-panel", running);
  hidden("match-hud", !running);
  hidden("court", !running);
  hidden("entry", !!room || busy);
  const searching =
    !!room?.public && room.status === "waiting" && !room.connected[1];
  hidden("invitation", !room || inPlay === true || room.public === true);
  hidden("share", typeof navigator.share !== "function");
  hidden("queue-status", !room?.public || inPlay);
  if (room?.public)
    text(
      "queue-status",
      room.connected[1]
        ? `You: ${room.ready[seat] ? "ready" : "not ready"} · Opponent: ${room.ready[1 - seat] ? "ready" : "not ready"}`
        : "No opponent yet. You can cancel at any time.",
    );
  hidden("ready", !room || room.status === "paused" || busy || searching);
  hidden("cancel", !room || room.status !== "waiting" || busy);
  hidden("leave", !room || room.status === "waiting" || busy);
  hidden("new-table", room?.status !== "finished" || busy);
  hidden("retry", !code || !token() || !terminal || busy);
  el<HTMLButtonElement>("ready").disabled =
    !inPlay &&
    ((room?.ready[seat] ?? false) ||
      (!!room?.public && !room.connected.every(Boolean)));
  el<HTMLButtonElement>("create").disabled = busy;
  el<HTMLButtonElement>("quick").disabled = busy;
  text(
    "title",
    busy
      ? "Connecting…"
      : !room
        ? code
          ? "Join this table"
          : "Play a friend."
        : inPlay
          ? "Match options"
          : room.status === "paused"
            ? "Reconnecting"
            : room.status === "finished"
              ? room.winner === null
                ? "Match void"
                : room.winner === seat
                  ? "You won."
                  : "Opponent won."
              : searching
                ? "Finding an opponent…"
                : room.public
                  ? "Opponent found."
                  : "Your private table",
  );
  text(
    "detail",
    !room
      ? "Find an opponent or invite a friend. Best of three; first to 11, win by two."
      : inPlay
        ? "The match continues while options are open."
        : room.status === "waiting"
          ? searching
            ? "Waiting for another player. Search lasts up to two minutes. Keep this tab open, or cancel and play the CPU."
            : "Both players choose Ready to begin."
          : room.status === "paused"
            ? "The seat is reserved for 30 seconds. The interrupted point will be replayed."
            : room.reason +
              (frame
                ? ` · Games ${frame.games[seat]}–${frame.games[1 - seat]}`
                : ""),
  );
  text("room-code", code);
  inviteInput.value = code ? inviteUrl() : "";
  hidden(
    "friend-result",
    room?.status !== "finished" || room.winner === null || !frame,
  );
  if (room?.status === "finished" && room.winner !== null && frame) {
    latestResult = {
      id: (room.public ? "online:" : "friend:") + room.match,
      at: Date.now(),
      mode: room.public ? "online" : "friend",
      opponent: room.public ? "Online opponent" : "Friend",
      won: room.winner === seat,
      games: [frame.games[seat], frame.games[1 - seat]],
      bestRally: matchBest,
      returns: matchReturns,
      perfect: matchPerfect,
    };
    const progress = loadProgress();
    if (!progress.history.some((r) => r.id === latestResult!.id))
      saveProgress(recordResult(progress, latestResult));
    text(
      "friend-stats",
      `${matchBest} best rally · ${matchReturns} returns · ${matchPerfect} perfect contacts. Saved on this device.`,
    );
  }
  text(
    "ready",
    inPlay
      ? "Back to court"
      : room?.ready[seat]
        ? "Ready"
        : room?.status === "finished"
          ? "Rematch"
          : "Ready to play",
  );
  text("new-table", room?.public ? "Find another opponent" : "New table");
  text(
    "cancel",
    searching
      ? "Cancel search"
      : seat === 0 && !room?.public
        ? "Cancel invitation"
        : "Leave table",
  );
  if (room)
    for (const i of [0, 1])
      text(
        "seat" + i,
        (i === seat ? "You" : "Opponent") +
          " · " +
          (room.connected[i]
            ? room.ready[i]
              ? "Ready"
              : "Seated"
            : "Waiting"),
      );
  if (inPlay && !renderer && !loading) {
    loading = import("./view")
      .then((mod) => {
        renderer = mod.createCourt(el("court"));
        setCamera();
      })
      .catch(() => {
        notify("The court could not load. Reload to reconnect.");
        options = true;
        update();
      });
  }
}
function setCamera() {
  if (renderer) camera.value = renderer.setView(camera.value);
  try {
    localStorage.setItem("party.camera", camera.value);
  } catch {}
}
camera.onchange = setCamera;
el("options").onclick = () => {
  clear();
  options = true;
  update();
};
el("ready").onclick = () => {
  audio.unlock();
  if (room?.status === "playing") {
    options = false;
    update();
  } else send({ type: "ready" });
};
el("cancel").onclick = () => {
  if (seat === 0) send({ type: "cancel" });
  else {
    send({ type: "leave" });
    exitTable();
  }
};
function exitTable(destination = "/party") {
  terminal = true;
  generation++;
  clearTimeout(retryTimer);
  socket?.close();
  remember(null);
  location.assign(destination);
}
el("leave").onclick = () => {
  send({ type: "leave" });
  exitTable();
};
el("new-table").onclick = () => {
  send({ type: "leave" });
  exitTable(room?.public ? "/party?quick=1" : "/party?create=1");
};
function resetMatch() {
  renderer?.reset();
  matchReturns = matchPerfect = matchBest = 0;
  latestResult = null;
  lastFrameAt = 0;
  frame = null;
  lastEvent = 0;
  held = null;
  keys.clear();
  feedback = "";
  options = false;
}
async function locate() {
  if (import.meta.env.DEV && !import.meta.env.VITE_PARTY_SERVER)
    return (
      (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/private-socket"
    );
  if (import.meta.env.VITE_PARTY_SERVER)
    return import.meta.env.VITE_PARTY_SERVER as string;
  const res = await fetch("/api/party", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error("Online tables are unavailable. Try again.");
  const { url } = await res.json();
  if (typeof url !== "string" || !/^wss:\/\//.test(url))
    throw new Error("Invalid private court endpoint");
  return url;
}
async function connect(intent: "create" | "join" | "resume" | "matchmake") {
  health.receive(performance.now());
  health.rtt = null;
  health.jitter = 0;
  busy = true;
  terminal = false;
  notify("");
  update();
  const mine = ++generation;
  let syncTimer = 0;
  let handshakeTimer = 0;
  let watchdog = 0;
  try {
    const endpoint = await locate();
    if (mine !== generation) return;
    const ws = (socket = new WebSocket(endpoint));
    let abandoned = false;
    const disconnected = () => {
      if (abandoned) return;
      abandoned = true;
      clearInterval(syncTimer);
      clearInterval(watchdog);
      clearTimeout(handshakeTimer);
      if (mine !== generation || terminal) return;
      running = false;
      busy = false;
      held = null;
      keys.clear();
      notify("Connection interrupted.");
      if (token() && retries < 14) {
        busy = true;
        update();
        retryTimer = window.setTimeout(
          () => void connect("resume"),
          Math.min(2300, 350 + retries++ * 220),
        );
      } else {
        terminal = true;
        room = null;
        notify("Online table unavailable. Reconnect or return to the lobby.");
        update();
      }
    };
    // Cover both socket establishment and the seat acknowledgement. A lost
    // endpoint must never leave the invitation stuck on Connecting forever.
    handshakeTimer = window.setTimeout(() => {
      disconnected();
      ws.close(4000, "Handshake timed out");
    }, 10000);
    ws.onopen = () => {
      if (mine !== generation || abandoned) {
        ws.close();
        return;
      }
      health.receive(performance.now());
      watchdog = window.setInterval(() => {
        if (mine !== generation) return;
        const now = performance.now();
        if (
          health.state(now) === "disconnected" ||
          (room?.status === "playing" &&
            lastFrameAt > 0 &&
            now - lastFrameAt > NETWORK.reconnectAfter)
        ) {
          disconnected();
          ws.close(4000, "Match updates stopped");
        }
      }, 1000);
      synced = false;
      bestRTT = Infinity;
      send({ type: "sync", client: performance.now() });
      send({ type: intent, code, token: token() });
      syncTimer = window.setInterval(
        () => send({ type: "sync", client: performance.now() }),
        2000,
      );
    };
    ws.onmessage = (e) => {
      if (mine !== generation || abandoned) return;
      health.receive(performance.now());
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        ws.close(1007, "Invalid response");
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "sync") {
        const rtt = performance.now() - msg.client;
        health.sample(rtt);
        if (!synced || rtt <= bestRTT + 5) {
          offset = msg.server - (msg.client + rtt / 2);
          bestRTT = Math.min(rtt, bestRTT);
          synced = true;
        }
        return;
      }
      if (msg.type === "error" || msg.type === "closed") {
        terminal = true;
        busy = false;
        room = null;
        resetMatch();
        remember(null);
        notify(msg.reason);
        if (msg.type === "closed" || intent === "resume" || intent === "join") {
          code = "";
          history.replaceState(null, "", "/party");
        }
        ws.close();
        update();
        return;
      }
      if (msg.type === "seat") {
        clearTimeout(handshakeTimer);
        seat = msg.side;
        code = msg.code;
        remember(msg.token);
        history.replaceState(null, "", inviteUrl());
        busy = false;
        retries = 0;
        if (intent === "create") void copyInvite();
        return;
      }
      if (msg.type === "room") {
        if (room?.match !== msg.match) resetMatch();
        if (room?.status === "playing" && msg.status !== "playing") clear();
        if (msg.status === "playing" && room?.status !== "playing")
          lastFrameAt = performance.now();
        room = msg;
        busy = false;
        update();
        return;
      }
      if (msg.type === "frame" && msg.match === room?.match) {
        lastFrameAt = performance.now();
        if (
          frame?.rally !== msg.rally ||
          !["rally", "ready"].includes(msg.phase)
        )
          held = null;
        frame = msg as Snapshot;
        if (!synced) offset = frame.at - performance.now();
        const local = frame.events
          .filter((e) => e.id > lastEvent)
          .map((e) => {
            lastEvent = e.id;
            const s = seat === 0 ? 1 : -1;
            return {
              ...e,
              side:
                e.side === undefined
                  ? undefined
                  : e.side === seat
                    ? (0 as const)
                    : (1 as const),
              position: {
                x: e.position.x * s,
                y: e.position.y,
                z: e.position.z * s,
              },
            };
          });
        audio.playEvents(local);
        const best = Math.max(matchBest, frame.count);
        if (best > matchBest) {
          matchBest = best;
          saveProgress(recordBest(loadProgress(), matchBest));
        }
        const contacts = contactTotals(local);
        matchReturns += contacts.returns;
        matchPerfect += contacts.perfect;
        for (const e of local) {
          renderer?.hit(e);
          if (e.side === 0 && (e.kind === "whiff" || e.kind === "paddle")) {
            feedback =
              e.kind === "whiff"
                ? e.text || "Miss"
                : e.perfectReturn
                  ? "Perfect return"
                  : e.cleanRun
                    ? `Clean return · ${e.cleanRun} in a row`
                    : "";
            feedbackUntil = performance.now() + 550;
          }
        }
        text("mine", String(frame.score[seat]));
        text("theirs", String(frame.score[1 - seat]));
        text("games", `Games ${frame.games[seat]}–${frame.games[1 - seat]}`);
        text("rally-count", frame.count > 1 ? ` · Rally ${frame.count}` : "");
        if (room?.status === "finished") update();
      }
    };
    ws.onclose = disconnected;
  } catch {
    if (mine !== generation) return;
    busy = false;
    if (intent === "resume" && token() && retries < 14) {
      busy = true;
      notify("Reconnecting to your table…");
      retryTimer = window.setTimeout(
        () => void connect("resume"),
        Math.min(2300, 350 + retries++ * 220),
      );
    } else {
      terminal = true;
      room = null;
      notify("Online tables are unavailable. Try again.");
    }
    update();
  }
}
el("retry").onclick = () => void connect(token() ? "resume" : "join");
el("create").onclick = () => void connect("create");
el("quick").onclick = () => void connect("matchmake");
el("join").onsubmit = (e) => {
  e.preventDefault();
  code = parseInvite(codeInput.value, location.origin) ?? "";
  if (!code) {
    code = "";
    notify("Paste a six-character code or an invite link from this site.");
    return;
  }
  void connect("join");
};
el("lobby").onclick = () => {
  if (room?.status === "playing") send({ type: "leave" });
};
function input(action: Action, recipe: ShotRecipe = held ?? lastShot) {
  if (
    !frame ||
    !running ||
    (action !== "clear" &&
      performance.now() - lastFrameAt > NETWORK.frameStalledAfter)
  )
    return;
  const spin = readSpin(keys, binds);
  send({
    type: "input",
    match: frame.match,
    rally: frame.rally,
    seq: ++sequence,
    at: serverNow(),
    action,
    recipe,
    dx: spin.horizontal,
    dz: -spin.vertical,
    yaw,
    pitch,
  });
}
function press(recipe: ShotRecipe) {
  if (
    !running ||
    held ||
    performance.now() - lastFrameAt > NETWORK.frameStalledAfter
  )
    return;
  audio.unlock();
  held = lastShot = recipe;
  began = performance.now();
  input("press", recipe);
}
function release(recipe: ShotRecipe) {
  if (held !== recipe) return;
  input("release", recipe);
  held = null;
}
function clear() {
  keys.clear();
  input("clear");
  held = null;
}
addEventListener("blur", clear);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clear();
});
addEventListener("keydown", (e) => {
  if (!running || e.repeat || e.ctrlKey || e.metaKey) return;
  const recipe = recipes.find((r) => binds[r] === e.code);
  if (recipe) {
    e.preventDefault();
    press(recipe);
    return;
  }
  if (e.code === "Escape" || e.code === binds.settings) {
    el("options").click();
    return;
  }
  if (e.code === binds.mute) {
    el("sound").click();
    return;
  }
  if (!Object.values(binds).includes(e.code)) return;
  e.preventDefault();
  keys.add(e.code);
  if (e.code === binds.aimLeft) yaw = Math.min(0.33, yaw + 0.04);
  if (e.code === binds.aimRight) yaw = Math.max(-0.33, yaw - 0.04);
  if (e.code === binds.aimUp) pitch = Math.min(-0.17, pitch + 0.04);
  if (e.code === binds.aimDown) pitch = Math.max(-0.65, pitch - 0.04);
  input("move");
});
addEventListener("keyup", (e) => {
  if (!running) return;
  const r = recipes.find((r) => binds[r] === e.code);
  if (r) {
    e.preventDefault();
    release(r);
  } else if (keys.delete(e.code)) input("move");
});
const main = app.querySelector("main")!;
main.addEventListener("pointermove", (e) => {
  if (!running) return;
  yaw = Math.max(-0.33, Math.min(0.33, (0.5 - e.clientX / innerWidth) * 0.7));
  pitch = Math.max(
    -0.65,
    Math.min(-0.17, -0.17 - (e.clientY / innerHeight) * 0.48),
  );
});
main.oncontextmenu = (e) => {
  if (running) e.preventDefault();
};
main.addEventListener("pointerdown", (e) => {
  const target = e.target as HTMLElement,
    button = target.closest<HTMLButtonElement>("[data-recipe]");
  if (
    !running ||
    (!button && target.closest("header,button,select,input,details"))
  )
    return;
  e.preventDefault();
  target.setPointerCapture(e.pointerId);
  press(
    (button?.dataset.recipe as ShotRecipe) ??
      (e.button === 2 ? "chop" : "topspin"),
  );
});
main.addEventListener("pointerup", () => {
  if (held) release(held);
});
main.addEventListener("pointercancel", clear);
function draw() {
  const now = performance.now();
  const stale =
    room?.status === "playing" &&
    lastFrameAt > 0 &&
    now - lastFrameAt > NETWORK.frameStalledAfter;
  const state = health.state(now);
  const label = busy
    ? "Connecting…"
    : socket?.readyState !== WebSocket.OPEN
      ? "Not connected"
      : stale || state === "stalled"
        ? "Waiting for updates…"
        : health.rtt === null
          ? "Measuring connection…"
          : `${Math.round(health.rtt)} ms${state === "unstable" ? " · Unstable" : ""}`;
  text("connection", label);
  el("connection").dataset.quality = stale ? "stalled" : state;
  if (room?.status === "paused" && room.deadline !== null) {
    text(
      "detail",
      `Seat reserved · ${Math.max(0, Math.ceil((room.deadline - serverNow()) / 1000))}s to reconnect. The interrupted point will be replayed.`,
    );
  }
  if (stale && held) clear();
  if (running && frame) {
    const advance = Math.min(
      0.215,
      Math.max(0, (serverNow() - frame.at) / 1000 + INPUT_LEAD),
    );
    const spin = readSpin(keys, binds),
      charge = held ? Math.min(1, (performance.now() - began) / 700) : 0;
    const target = renderer?.draw(
      frame,
      seat,
      advance,
      charge,
      held ?? lastShot,
      yaw,
      pitch,
      reduced,
    );
    const tuning = SHOT_TUNING[held ?? lastShot],
      remaining =
        frame.contactAt === null
          ? null
          : frame.contactAt -
            frame.time -
            advance -
            tuning.startup * (1 - charge * 0.16);
    const incoming =
      frame.phase === "rally" &&
      frame.lastHitter !== seat &&
      remaining !== null;
    for (const button of shots.querySelectorAll<HTMLButtonElement>(
      "[data-recipe]",
    )) {
      const active = button.dataset.recipe === (held ?? lastShot);
      button.classList.toggle("selected", active);
      button.style.setProperty("--charge", active ? charge * 100 + "%" : "0%");
    }
    const reticle = el("online-target");
    reticle.hidden =
      !target?.visible || !["ready", "rally", "toss"].includes(frame.phase);
    if (target) {
      reticle.style.left = target.x + "px";
      reticle.style.top = target.y + "px";
      reticle.style.width =
        120 * targetScale * Math.max(0.7, Math.min(1.3, innerHeight / 1080)) +
        "px";
      reticle.dataset.icon = targetIcon.value;
      const geometry = targetTimingGeometry(
        remaining ?? 0,
        frame.timing.good,
        incoming && !stale && frame.timing.reachable,
      );
      reticle.querySelector<SVGElement>(".timing-ring")!.style.display =
        incoming ? "" : "none";
      reticle
        .querySelector(".green")!
        .setAttribute(
          "d",
          geometry.showGreen
            ? ringArc(geometry.zoneStart, geometry.zoneEnd)
            : "",
        );
      reticle
        .querySelector(".marker")!
        .setAttribute("transform", `rotate(${geometry.angle} 70 70)`);
    }
    text(
      "prompt",
      stale
        ? "Waiting for match updates…"
        : frame.phase === "ready"
          ? frame.server === seat
            ? `${keyName(binds.topspin)} or tap to serve`
            : "Opponent to serve"
          : frame.phase === "point" || frame.phase === "game"
            ? frame.reason
            : feedback && performance.now() < feedbackUntil
              ? feedback
              : incoming
                ? "Release in green"
                : frame.phase === "toss"
                  ? "Serving"
                  : "Opponent’s return",
    );
    hidden("spin", !spin.pressed.length && !held);
    text(
      "spin",
      spin.pressed.length
        ? spin.pressed.map((a) => keyName(binds[a])).join(" + ") +
            " · " +
            spin.label
        : held
          ? `Preparing ${held}`
          : "",
    );
  }
  requestAnimationFrame(draw);
}
update();
requestAnimationFrame(draw);
if (code) void connect(token() ? "resume" : "join");
else if (new URLSearchParams(location.search).has("quick"))
  void connect("matchmake");
else if (new URLSearchParams(location.search).has("create"))
  void connect("create");
