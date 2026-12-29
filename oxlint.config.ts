import path from "node:path";
import process from "node:process";

import { defineHopeConfig } from "oxc-config-hope/oxlint";
import type { OxlintConfig } from "oxc-config-hope/oxlint";

process.env.OXLINT_TSGOLINT_PATH = path.resolve(
  import.meta.dirname,
  "node_modules/.bin",
  process.platform === "win32" ? "tsrs-lint.cmd" : "tsrs-lint",
);
process.env.TSRS_LINT_RUN_EXTERNAL_CODE = "1";

const oxlintConfig: OxlintConfig = defineHopeConfig(
  {
    ignore: ["**/dist/**", "**/coverage/**", "**/.agents/**", "**/node_modules/**"],
    options: {
      // 类型检查走 tsrs 后端，content mapper 让 `.vue` 导入也能被解析；
      // `pnpm typecheck` 仍作为独立的完整类型检查门禁。
      typeCheck: true,
      // 本仓**不允许** warning 存量：从 2026-10 起 maxWarnings 归零，warning 与 error 一样阻断 CI。
      // 确实有正当理由的「规模类」提示请在下面按文件单独豁免，并写清理由（见 precheck / plan-all /
      // io/index / cli/cli / acceptance 那几条），不要用总量上限去掩盖新增警告。
      denyWarnings: false,
      maxWarnings: 0,
    },
    rules: {
      complexity: "off",
      "max-depth": ["warn", 5],
      // 求解器里不少函数就是参数多、语句长，拆开反而更难读
      "max-params": ["warn", 6],
      "max-statements": "off",
      "max-lines-per-function": "off",
      "no-plusplus": "off",
      "require-unicode-regexp": "off",

      // —— 下面这些是「本项目的既定风格」与预设的冲突，逐条说明理由 ——
      // 预设会强制把 catch 参数改名为 err，`oxlint --fix` 曾因此把
      // `catch (error) { const err = error }` 改成 `catch (err) { const err = err }`，
      // 制造出 TDZ 运行时错误。这条规则纯风格，关掉。
      "unicorn/catch-error-name": "off",
      // core 刻意用函数声明（提升 + V8 内联友好），不用箭头函数
      "func-style": "off",
      // 求解器热循环里大量 i/j/s/a/b 这类短名
      "id-length": "off",
      // 开了 noUncheckedIndexedAccess，取值后必须断言；`!` 是这里最清晰的写法
      "typescript/no-non-null-assertion": "off",
      "typescript/explicit-function-return-type": "off",
      // 只给公开 API 写 jsdoc，不要求每个函数都补 @param/@returns
      "jsdoc/require-param": "off",
      "jsdoc/require-returns": "off",
      // 单行 guard 是热路径里的常规写法
      curly: "off",
      // undefined 在本项目里是有意使用的（例如「不限考场」）
      "no-undefined": "off",
      // 求解器用 `>> 1` 做快速折半、用位运算判奇偶
      "no-bitwise": "off",
      // 求解器里的工具函数互相递归，声明顺序不等于使用顺序
      "no-use-before-define": "off",
      "no-shadow": "off",
      // 对原始值用 toBe 是刻意的
      "vitest/prefer-strict-equal": "off",
      "vitest/no-conditional-in-test": "off",
      "unicorn/prefer-single-call": "off",
      // core 保证零 Node 依赖，但 scripts/ 和 io 的 node 子路径本来就要用
      "import/no-nodejs-modules": "off",
      // SheetJS（vendor 的 xlsx）的官方用法就是命名空间导入，对 CJS 包改用具名导入
      // 互操作不可靠；io / examples 里全程 `XLSX.utils.*`，保持命名空间更稳
      "import/no-namespace": "off",
      // 项目里有两处**刻意**做 JSON 往返：job-contract 测试要证明 job 是纯 JSON 可序列化，
      // web 的 json-patch 只接受 JSON 值。structuredClone 语义更宽（保留 Date/Map 等
      // 非 JSON 形态），换过去等于改行为，所以保留 JSON 往返
      "unicorn/prefer-structured-clone": "off",
      // 与上面 `typescript/explicit-function-return-type` 同一个理由：返回值让 TS 推导。
      // Vue composable 的返回对象是一堆 ref + 方法，写全类型又长又容易和实现漂移
      "typescript/explicit-module-boundary-types": "off",
      // typeCheck 关掉时这条会误判：`a[k] = b[k]`（k 是 keyof 联合）必须靠泛型 K
      // 才能过类型检查，去掉 K 之后联合键写入会被推成 never
      "typescript/no-unnecessary-type-parameters": "off",
    },
  },
  {
    // 算法内核是密集的数值循环，性能优先：关掉一批「写起来更优雅但更慢」的风格规则
    files: ["packages/core/src/**", "packages/io/src/**"],
    rules: {
      "prefer-destructuring": "off",
      "prefer-object-spread": "off",
      "prefer-spread": "off",
      "typescript/prefer-for-of": "off",
      "unicorn/prefer-array-flat": "off",
      "unicorn/prefer-code-point": "off",
      "unicorn/prefer-spread": "off",
    },
  },
  {
    // 脚本、示例与构建配置：允许直接 process.exit / console
    files: ["scripts/**/*.ts", "examples/**/*.mjs", "*.config.ts"],
    rules: {
      "no-console": "off",
      "unicorn/no-process-exit": "off",
    },
  },
  {
    files: ["**/test/**/*.ts"],
    plugins: ["eslint", "vitest"],
    rules: {
      "vitest/max-expects": ["warn", { max: 16 }],
      // beforeEach/afterEach 里清 localStorage、重置 pinia 是标准写法；
      // 这条规则要求把 setup 内联进每个用例，只会让测试更啰嗦
      "vitest/no-hooks": "off",
      // 测试里的 stub 类（例如 jsdom 缺的 ResizeObserver 最小实现）只是为了凑出接口形状，
      // 方法本来就不需要 this
      "class-methods-use-this": "off",
    },
  },
  {
    // CLI 的 fail() 必须立刻带退出码结束进程；EXAM_SEAT_DEBUG 是刻意的调试开关，
    // 这两件事在命令行工具里就是正常写法
    files: ["packages/cli/src/**"],
    plugins: ["unicorn", "node"],
    rules: {
      "unicorn/no-process-exit": "off",
      "node/no-process-env": "off",
    },
  },
  {
    // precheck 是「一份预检规则集」，526 行（不含空行/注释）超过预设 500 的阈值。
    // 拆文件会让预检规则散落两处，反而不利于和求解器对照阅读，这里只对这一个文件放开
    files: ["packages/core/src/precheck.ts"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    // plan-all 是「多场次排考」的完整规则集：分房、逐时段兼容门控、合并座位、硬规则校验
    // 彼此耦合，拆开会让 §5.1 那条硬规则散落多处；578 行（不含空行/注释）超阈值，
    // 与 precheck.ts 同样按单文件放开
    files: ["packages/core/src/plan-all.ts"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    // acceptance 是「一键验收」脚本：所有断言按场景顺序线性排列，拆成多个文件会让
    // 「跑一遍就能看懂全貌」这件事失效；937 行（不含空行/注释）超阈值，同样单文件放开
    files: ["examples/acceptance.mjs"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    // io 的公共面：roster 解析 / 缺考应用 / 工作簿组装 / 导出编排都在这里，
    // 调用方按 `@exam-seat/io` 一个入口取用；拆成多文件会让「导入契约」散落，
    // 反而不利于与 core 的 job 契约对照阅读。572 行超阈值，单文件放开。
    files: ["packages/io/src/index.ts"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    // cli.ts 是「所有子命令的定义处」：选项、参数校验、退出码、人类可读摘要一一对应，
    // 拆开会让「退出码语义」分居两处；601 行超阈值，同样单文件放开
    files: ["packages/cli/src/cli.ts"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    // Vue 单文件组件会把模板里用到的每个子组件都算成一次 import，15 个的上限对
    // 「页面型」组件太紧（App.vue 23、StepExclude 18）；放宽到 40，
    // 仍能挡住真正失控的巨型组件。类型检查由 tsc --noEmit --runExternalCode 负责，这里只是风格提示。
    files: ["packages/web/src/**"],
    rules: {
      "import/max-dependencies": ["warn", { max: 40 }],
    },
  },
  {
    // `packages/web/src/components/ui/**` 是 `shadcn-vue add` 生成的组件结构：
    // 组件 .vue 从同目录 index.ts 取 variants，天然形成 import 环（38 条）；
    // 其余几条也都是生成代码的固定写法。这部分是上游产物，不按本仓风格重写，
    // 只关掉这几条风格规则，error 级规则照常生效。
    files: ["packages/web/src/components/ui/**"],
    rules: {
      "import/no-cycle": "off",
      "unicorn/no-negated-condition": "off",
      "no-negated-condition": "off",
      "typescript/array-type": "off",
      "no-implicit-coercion": "off",
      "no-else-return": "off",
    },
  },
  {
    // oxlint 认不出 `.vue` 的导出（见文件开头「两条经验」第 1 条），
    // 于是 main.ts 里的 App 在 oxlint 眼里是 error type，no-unsafe-argument 纯属误报；
    // web 的类型检查交给 tsc --noEmit --runExternalCode
    files: ["packages/web/src/main.ts"],
    rules: {
      "typescript/no-unsafe-argument": "off",
    },
  },
  {
    // desktop 是**纯 JS（.mjs）**，类型门禁靠 `tsc --checkJs`（见 packages/desktop/tsconfig.json）。
    // 对这类文件 JSDoc 的 `@type` 是**唯一的**注解手段，不是冗余；
    // `check-tag-names` 是给 `.ts` 项目设计的（那边有类型系统，`@type` 才「冗余」）。
    files: ["packages/desktop/**/*.mjs"],
    rules: {
      "jsdoc/check-tag-names": "off",
    },
  },
);

export default oxlintConfig;
