import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? "/store-ui/" : "/",
  publicDir: false,
  server: {
    proxy: Object.fromEntries(
      ["/dokban-alerts.js","/api", "/storage", "/fonts", "/brand"].map((path) => [
        path,
        "http://127.0.0.1:8000",
      ]),
    ),
  },
}));
