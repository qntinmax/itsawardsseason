import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/ballot.json": "http://127.0.0.1:8080",
      "/media": "http://127.0.0.1:8080",
    },
  },
});
