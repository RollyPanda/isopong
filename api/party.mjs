import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import platform from "../server/generated/platform.cjs";
const { Sandbox } = platform;

let starting;
let cached;
async function locate() {
  if (cached && cached.until > Date.now()) return cached.url;
  const payload = await readFile(
    join(process.cwd(), "server/generated/party.cjs"),
  );
  const worker = await Sandbox.getOrCreate({
    name:
      "isopong-" +
      (process.env.VERCEL_ENV === "production" ? "live-" : "test-") +
      createHash("sha256").update(payload).digest("hex").slice(0, 10),
    ports: [3031],
    region: "iad1",
    resources: { vcpus: 1 },
    timeout: 45 * 60_000,
    persistent: true,
    resume: true,
  });
  const url = worker.domain(3031);
  const healthy = async () => {
    try {
      const r = await fetch(url + "/health", {
        signal: AbortSignal.timeout(2500),
      });
      return r.ok && (await r.json()).service === "isopong-private-v1";
    } catch {
      return false;
    }
  };
  if (!(await healthy())) {
    await worker.writeFiles([{ path: "party.cjs", content: payload }]);
    await worker.runCommand({
      cmd: "node",
      args: ["party.cjs"],
      cwd: worker.cwd,
      detached: true,
    });
    for (let i = 0; i < 15; i++) {
      if (await healthy()) break;
      if (i === 14) throw new Error("Private court startup timed out");
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  cached = {
    url: url.replace(/^https:/, "wss:") + "/play",
    until: Date.now() + 12000,
  };
  return cached.url;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  if (process.env.ISOPONG_PRIVATE_ALPHA === "off")
    return res.status(503).json({ error: "Private tables are offline." });
  try {
    starting ??= locate().finally(() => {
      starting = undefined;
    });
    return res.json({ url: await starting });
  } catch (e) {
    console.error("party_start", e.message);
    return res
      .status(503)
      .json({ error: "The private court could not start. Try again shortly." });
  }
}
