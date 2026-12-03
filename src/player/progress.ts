/** Device-local progress. Never stores invite codes, seat tokens, or opponent identities. */
export const PROGRESS_KEY = "isopong.progress.v1";
export type Result = {
  id: string;
  at: number;
  mode: "solo" | "friend" | "online";
  opponent: string;
  won: boolean;
  games: [number, number];
  bestRally: number;
  returns: number;
  perfect: number;
};
export type Progress = {
  bestRally: number;
  tutorial: boolean;
  daily: { day: string; best: number };
  history: Result[];
};
export function dayKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
const count = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n)
    ? Math.max(0, Math.min(100000, Math.floor(n)))
    : 0;
export function readProgress(raw: string | null, day = dayKey()): Progress {
  const empty: Progress = {
    bestRally: 0,
    tutorial: false,
    daily: { day, best: 0 },
    history: [],
  };
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object") return empty;
    const history: Result[] = [];
    for (const r of Array.isArray(value.history) ? value.history : []) {
      if (
        !r ||
        typeof r.id !== "string" ||
        r.id.length > 100 ||
        !Number.isFinite(r.at) ||
        typeof r.won !== "boolean" ||
        !["solo", "friend", "online"].includes(r.mode) ||
        !Array.isArray(r.games) ||
        r.games.length !== 2
      )
        continue;
      if (history.some((v) => v.id === r.id)) continue;
      history.push({
        id: r.id,
        at: r.at,
        won: r.won,
        mode: r.mode,
        opponent:
          r.mode === "friend"
            ? "Friend"
            : r.mode === "online"
              ? "Online opponent"
              : ["beginner", "club", "expert"].includes(r.opponent)
                ? r.opponent
                : "beginner",
        games: [count(r.games[0]), count(r.games[1])],
        bestRally: count(r.bestRally),
        returns: count(r.returns),
        perfect: Math.min(count(r.returns), count(r.perfect)),
      });
      if (history.length === 20) break;
    }
    return {
      bestRally: count(value.bestRally),
      tutorial: value.tutorial === true,
      daily: {
        day,
        best: value.daily?.day === day ? count(value.daily.best) : 0,
      },
      history,
    };
  } catch {
    return empty;
  }
}
export function loadProgress(): Progress {
  try {
    return readProgress(localStorage.getItem(PROGRESS_KEY));
  } catch {
    return readProgress(null);
  }
}
export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* Play remains available in private / full storage. */
  }
}
export function recordBest(
  p: Progress,
  rally: number,
  day = dayKey(),
): Progress {
  return {
    ...p,
    bestRally: Math.max(p.bestRally, count(rally)),
    daily: {
      day,
      best: Math.max(p.daily.day === day ? p.daily.best : 0, count(rally)),
    },
  };
}
export function recordResult(p: Progress, result: Result): Progress {
  if (p.history.some((r) => r.id === result.id)) return p;
  return {
    ...recordBest(p, result.bestRally),
    history: [result, ...p.history].slice(0, 20),
  };
}
export const DAILY_GOAL = 8;
export function resultText(r: Result, origin = location.origin) {
  const opponent =
    r.mode === "friend"
      ? "a friend"
      : r.mode === "online"
        ? "an online opponent"
        : r.opponent + " CPU";
  return `IsoPong: ${r.won ? "won" : "played"} ${r.games[0]}–${r.games[1]} against ${opponent}. Best rally: ${r.bestRally} returns. Play: ${origin}/`;
}

/** Count resolved returns, not serves, previews, or opponent contacts. */
export function contactTotals(
  events: readonly {
    kind: string;
    side?: number;
    strokeType?: string;
    perfectReturn?: boolean;
  }[],
) {
  let returns = 0,
    perfect = 0;
  for (const event of events)
    if (
      event.kind === "paddle" &&
      event.side === 0 &&
      event.strokeType !== "serve"
    ) {
      returns++;
      if (event.perfectReturn) perfect++;
    }
  return { returns, perfect };
}
