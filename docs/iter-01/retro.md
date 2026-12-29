# retro.md · 第 1 轮

## 第 1 轮（2026-12-29）

- **卡在哪 / 怎么解**：`better-sqlite3@11.10.0` 在本机 Node 22 下没有预编译包、缺 Visual Studio 无法源码编译，解法是升级到 `better-sqlite3@13.2.0`（自带预编译二进制）并在 `pnpm-workspace.yaml` 配 `onlyBuiltDependencies` 允许构建脚本；另外验收测试 import 路径少写一层 `../` 导致 Red 阶段模块找不到，改成 `../../src/app.js` 后跑通 Green。（证据：`package.json`、`pnpm-workspace.yaml`、`tests/iter-1/borrow.test.ts:3`）
- **代价**：砍掉还书、幂等、角色权限拒绝与并发占用（A2 已列明），本轮只做「管理员新增副本 + 员工借书 + 超量拒借」一条垂直切片；不砍就要在本轮引入状态机与角色表，半天内无法把三条 AC 都跑出真实红绿与变异证据。
- **下轮候选**：AC-1.4–1.7（还书成功、重复借还幂等、到期日自然日口径），已排在 `docs/整体迭代计划.md` 迭代 2（半天 3）。
