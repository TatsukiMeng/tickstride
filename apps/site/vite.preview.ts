import { defineConfig } from "vite";

// 预览与托管使用同一棵静态目录，深链接直接读取各自的 index.html。
export default defineConfig({
  base: process.env.SITE_BASE ?? "/",
  appType: "mpa",
  build: { outDir: "dist/client" },
  preview: { host: "127.0.0.1" },
});
