import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);
function revision() {
  if (process.env.VERCEL_GIT_COMMIT_SHA)
    return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try {
    return execFileSync("git", ["rev-parse", "--short=7", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "local";
  }
}
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __BUILD_REVISION__: JSON.stringify(revision()),
  },
  server: {
    proxy: {
      "/private-socket": {
        target: "ws://127.0.0.1:3031",
        ws: true,
        rewrite: () => "/play",
      },
    },
  },
  build: {
    rollupOptions: {
      output: { manualChunks: { engine: ["three"] } },
    },
  },
});
