# agent-notes · 每人一份

> 按轮追加，**每人三行、本人手写**。这份是防「1 人干 1 人签」的自述记录，不能由 AI 代填。

## 第 1 轮 · 姓名：H1380（本人填写）

1. **我让 agent 做了什么**：按闸门 A1 的 AC-2.5 / AC-1.1 / AC-1.2 写验收测试与 `src/app.ts` 实现，先跑红、再改绿，并按 A3 做三项变异验证。
2. **它错在哪**：`tests/iter-1/copies.test.ts:1` 和 `borrow.test.ts:1` 的 import 少写一层 `../`（写成 `../src/app.js`）；首次 `publish.mjs 1` 还把 `node_modules` 提交进了仓库。
3. **我怎么发现的**：看它跑 `pnpm typecheck` 报「找不到模块 `../src/app.js`」才发现路径少一层；又看 `git ls-files node_modules | wc -l` 不为 0，要求它加 `.gitignore` 并 `git rm -r --cached node_modules` 清掉。

> 小组另一人若参与，请另起一段 `## 第 1 轮 · 姓名：_____` 同样写三行；模板与三条禁忌见课程包 `templates/agent-notes模板.md`。
