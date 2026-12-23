import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Ports come from the environment so each test worker can run its own copy.
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const root = fileURLToPath(new URL(".", import.meta.url));
const repoModules = fileURLToPath(new URL("../node_modules", import.meta.url));

export default defineConfig({
  plugins: [react()],
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE ?? "node_modules/.vite",
  server: {
    host: "127.0.0.1",
    port: webPort,
    strictPort: true,
    cors: false,
    proxy: {
      "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
    },
    // Serve only the frontend and its packages, never the rest of the repo or the database.
    fs: { strict: true, allow: [root, repoModules] },
  },
});
