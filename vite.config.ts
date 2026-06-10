import { defineConfig } from "vite";
import { resolve } from "node:path";

/**
 * Multi-page Vite config:
 *   - "/"            -> the slot itself (index.html)
 *   - "/lobby/"      -> the GameTest QA lobby (lobby/index.html)
 *
 * The lobby loads the slot in an iframe and passes a `?balance=N`
 * URL parameter to override the slot's starting balance.
 */
export default defineConfig({
  base: "./",
  server: { port: 5173, open: "/lobby/" },
  build: {
    target: "es2022",
    sourcemap: true,
    rollupOptions: {
      input: {
        slot:  resolve(__dirname, "index.html"),
        lobby: resolve(__dirname, "lobby/index.html"),
      },
    },
  },
});
