import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Plain static SPA. `base: "./"` keeps every asset URL relative so the build
// works under the GitHub Pages project path (/rackcraft-studio-pro/), at a
// domain root, or from a plain file server — no rewrite rules needed.
export default defineConfig({
  base: "./",
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [tailwindcss(), viteReact()],
  build: {
    // Heavy views (3D, floor plan import, digitizer) are already lazy-loaded
    // per tab in Studio.tsx; keep the warning threshold above the three.js
    // chunk so real regressions still stand out.
    chunkSizeWarningLimit: 1200,
  },
});
