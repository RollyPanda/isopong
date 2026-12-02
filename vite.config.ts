import { defineConfig } from "vite";

export default defineConfig({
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
