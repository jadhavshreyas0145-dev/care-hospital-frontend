import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Two React pages (home and the ads landing page). Everything in public/ is copied as it is:
// images, the hero video, config.js and the pages that are still plain HTML.
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, "index.html"), appointment: resolve(import.meta.dirname, "appointment.html") },
    },
  },
  server: { port: 3000 },
});
