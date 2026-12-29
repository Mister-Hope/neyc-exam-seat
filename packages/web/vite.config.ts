import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";

import type ts from "typescript-native-bridge";
import { defineConfig } from "vite";
import { registerTS } from "vue/compiler-sfc";

import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";

const require = createRequire(import.meta.url);
// Vue 3.5's compiler-sfc requires the TypeScript 6 JS API; bridge it to the TS7 native backend.
const tsBridge = require("typescript-native-bridge") as typeof ts;

registerTS(() => tsBridge);

const scriptFs = {
  fileExists(file: string): boolean {
    try {
      return statSync(file).isFile();
    } catch {
      return false;
    }
  },
  readFile(file: string): string | undefined {
    return readFileSync(file, "utf-8");
  },
};

/**
 * Web 应用构建配置。
 *
 * - 根目录就是 `packages/web`，产物落在 `packages/web/dist`。
 * - UI 用 shadcn-vue（源码进仓库）+ Tailwind v4（`@tailwindcss/vite`）。
 * - `@exam-seat/core` / `@exam-seat/io` 直接 alias 到源码：单仓开发时改核心包立刻热更新， 也不必先 `pnpm --filter
 *   @exam-seat/core build`。
 * - Solver 走 ES module worker（`src/workers/solver.worker.ts`）。
 */
export default defineConfig({
  plugins: [vue({ script: { fs: scriptFs } }), tailwindcss()],
  resolve: {
    alias: {
      "@": new URL("src", import.meta.url).pathname,
      "@exam-seat/core": new URL("../core/src/index.ts", import.meta.url).pathname,
      "@exam-seat/io": new URL("../io/src/index.ts", import.meta.url).pathname,
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 1500,
  },
  worker: {
    format: "es",
  },
});
