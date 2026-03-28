import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// Proxy config that skips browser navigations (Accept: text/html)
// so the SPA fallback serves index.html instead of hitting the API.
const apiOnly = {
  target: "http://localhost:8000",
  bypass(req: { headers: { accept?: string }; url?: string }) {
    if (req.headers.accept?.includes("text/html")) {
      return req.url; // let Vite serve the SPA
    }
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Three.js rarely changes — isolate it for long-lived browser caching
        manualChunks: (id: string) => {
          if (id.includes("/node_modules/three/")) return "vendor-three";
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/auth/login": "http://localhost:8000",
      "/auth/register": "http://localhost:8000",
      "/auth/callback/web": "http://localhost:8000",
      "/auth/callback/gmail": "http://localhost:8000",
      "/auth/gmail": "http://localhost:8000",
      "/auth/exchange": "http://localhost:8000",
      "/auth/refresh": "http://localhost:8000",
      "/auth/me": "http://localhost:8000",
      "/auth/link": "http://localhost:8000",
      "/auth/logout": "http://localhost:8000",
      "/newsletters": apiOnly,
      "/episodes": apiOnly,
      "/tts": apiOnly,
      "/inbox": apiOnly,
      "/webhooks": "http://localhost:8000",
      "/pipeline": "http://localhost:8000",
      "/static": "http://localhost:8000",
      "/health": "http://localhost:8000",
    },
  },
});
