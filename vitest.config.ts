import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import type ts from "typescript-native-bridge";
import { defineConfig } from "vitest/config";
import { registerTS } from "vue/compiler-sfc";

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

const resolvePath = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

/** 让测试直接跑 src，不必先构建 */
const sharedAlias = {
  "@exam-seat/core": resolvePath("./packages/core/src/index.ts"),
  "@exam-seat/io/node": resolvePath("./packages/io/src/node.ts"),
  "@exam-seat/io": resolvePath("./packages/io/src/index.ts"),
};

/**
 * Web 源码里用 `@/lib/...` 指代 `packages/web/src`，这个别名必须和 `packages/web/vite.config.ts`
 * 保持一致，否则从仓库根跑测试会解析失败。 （`@` 不会误吞 `@exam-seat/*`：别名匹配要求命中后紧跟 `/`。）
 */
const webAlias = {
  ...sharedAlias,
  "@": resolvePath("./packages/web/src"),
};

export default defineConfig({
  test: {
    projects: [
      {
        // 算法与命令行：纯 Node，零 DOM
        resolve: { alias: sharedAlias },
        test: {
          name: "node",
          include: ["packages/{core,io,cli}/test/**/*.test.ts"],
          environment: "node",
          testTimeout: 30_000,
        },
      },
      {
        // 网页：需要 DOM 与 Vue 单文件组件编译
        plugins: [vue({ script: { fs: scriptFs } })],
        resolve: { alias: webAlias },
        test: {
          name: "web",
          include: ["packages/web/test/**/*.test.ts"],
          environment: "jsdom",
        },
      },
    ],
  },
});
