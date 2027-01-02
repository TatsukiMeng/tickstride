import { defineConfig, type Plugin } from "vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFile } from "node:child_process";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import { fumadocsMdx } from "fumadocs-mdx/vite";

const base = process.env.SITE_BASE ?? "/";
function contentUpdates(): Plugin {
  return {
    name: "tickstride-site-content",
    apply: "serve",
    configureServer(server) {
      const scenarios = resolve("../../scenarios");
      server.watcher.add(scenarios);
      let timer: ReturnType<typeof setTimeout>;
      server.watcher.on("all", (_, path) => {
        if (
          !path.startsWith(resolve("content") + "/") &&
          !(path.startsWith(scenarios + "/") && path.endsWith(".json")) &&
          path !== resolve("scripts/art.ts")
        )
          return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          execFile("bun", ["scripts/generate.ts"], { cwd: server.config.root }, (err, stdout) => {
            if (err) {
              server.config.logger.error(err.message);
              return;
            }
            server.config.logger.info(stdout.trim());
            server.ws.send({ type: "full-reload" });
          });
        }, 80);
      });
    },
  };
}
export default defineConfig({
  base,
  publicDir: ".generated/public",
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: "react", test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
              ],
            },
          },
        },
      },
    },
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    fumadocsMdx(),
    tailwindcss(),
    tanstackStart({
      pages: (JSON.parse(readFileSync(".generated/pages.json", "utf8")) as string[]).map(
        (path) => ({ path }),
      ),
      prerender: {
        enabled: true,
        crawlLinks: false,
        autoStaticPathsDiscovery: false,
        autoSubfolderIndex: true,
        failOnError: true,
        concurrency: 4,
      },
    }),
    react(),
    contentUpdates(),
  ],
});
