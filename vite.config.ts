import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createServer } from "./server";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    fs: {
      allow: ["./client", "./shared"],
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "server/**"],
    },
  },
  build: {
    outDir: "dist/spa",
  },
  plugins: [react(), expressPlugin(), offlineShell()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./client"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
}));

function expressPlugin(): Plugin {
  return {
    name: "express-plugin",
    apply: "serve", // Only apply during development (serve mode)
    configureServer(server) {
      const app = createServer();

      // Add Express app as middleware to Vite dev server
      server.middlewares.use(app);
    },
  };
}

function offlineShell(): Plugin {
  return {
    name: "notebook-offline",
    apply: "build",
    enforce: "post",
    writeBundle(options) {
      const dir = options.dir!;
      const list = (folder: string) =>
        readdirSync(path.join(dir, folder))
          .filter((n) => !n.endsWith(".map") && !n.endsWith(".txt"))
          .map((n) => "/" + folder + "/" + n);
      const files = [
        "/index.html",
        "/manifest.webmanifest",
        "/notebook.svg",
        "/notebook-192.png",
        "/notebook-512.png",
        ...list("assets"),
        ...list("fonts"),
      ];
      const worker = readFileSync(
        path.resolve(__dirname, "client/service-worker.js"),
        "utf8",
      );
      const hash = createHash("sha256").update(worker);
      for (const file of files)
        hash.update(file).update(readFileSync(path.join(dir, file)));
      writeFileSync(
        path.join(dir, "sw.js"),
        worker
          .replace("__VERSION__", hash.digest("hex").slice(0, 16))
          .replace("__SHELL__", JSON.stringify(files)),
      );
    },
  };
}
