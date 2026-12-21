import { cpSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [{
    name: "yeet-camera-files",
    apply: "build",
    writeBundle({ dir }) {
      // The classic worker uses importScripts for the MediaPipe WASM runtime.
      // Preserve its relative URLs under both the Pages and localhost paths.
      const game = "games/yeet";
      for (const file of ["track-worker.js", "camera.mjs", "gestures.mjs", "tracking"]) {
        cpSync(join(game, file), join(dir ?? "dist", game, file), { recursive: true });
      }
    },
  }],
  build: {
    rollupOptions: {
      input: {
        hub: "index.html",
        roadster: "games/roadster/index.html",
        roadsterDossier: "games/roadster/dossier.html",
        afterglow: "games/afterglow/index.html",
        firstShowcase: "games/first-showcase/index.html",
        tipper: "games/tipper/index.html",
        yeet: "games/yeet/index.html",
        stillFlight: "games/still-flight/index.html",
      },
    },
  },
});
