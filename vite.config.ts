import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Use one canonical path when a Windows worktree is reached through a junction.
// Otherwise Vite's eager raw-source globs can mix drive letters in import paths.
const projectRoot = realpathSync(path.dirname(fileURLToPath(import.meta.url)));

export default defineConfig({
  root: projectRoot,
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(projectRoot, "src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 8000,
    strictPort: true,
    allowedHosts: [".e2b.app"],
  },
});
