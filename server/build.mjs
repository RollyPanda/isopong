import { build } from "esbuild";
await build({
  entryPoints: ["server/index.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  outfile: "server/generated/party.cjs",
  external: ["bufferutil", "utf-8-validate"],
});
// Bundle the Sandbox SDK's mixed ESM/CommonJS entry points for the function runtime.
await build({
  stdin: {
    contents: 'export { Sandbox } from "@vercel/sandbox"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  outfile: "server/generated/platform.cjs",
  external: ["undici", "@vercel/oidc"],
});
