import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cpSync } from "node:fs";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "local-monaco",
      closeBundle() {
        cpSync("node_modules/monaco-editor/min/vs", "dist/vs", {
          recursive: true,
        });
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    proxy: {
      "/health": "http://127.0.0.1:4000",
      "/api": "http://127.0.0.1:4000",
    },
  },
});
