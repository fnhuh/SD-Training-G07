# 迭代 1 · 红绿与变异证据

> 每条 AC 先看到红、再实现到绿；变异按 A3 改一行确认测试变红并还原。
> 机器可读标记供 `node tools/ac-coverage.mjs --iter 1` 核对。

## Red（2026-12-29 20:03）

按 A1 的三条测试路径写好 Vitest 验收测试后运行 `pnpm test`，在 `src/` 尚不存在时两个测试套件均失败：

```
FAIL  tests/iter-1/borrow.test.ts  Error: Cannot find module '../src/app.js'
FAIL  tests/iter-1/copies.test.ts  Error: Cannot find module '../src/app.js'
Test Files  2 failed (2)
```

<!-- ev AC-2.5 red 2026-12-29T20:03 -->
<!-- ev AC-1.1 red 2026-12-29T20:03 -->
<!-- ev AC-1.2 red 2026-12-29T20:03 -->

## Green（2026-12-29 20:04）

实现 `src/app.ts`（Fastify + Zod + better-sqlite3，事务内建借阅单与副本置 borrowed 原子提交）后运行 `pnpm typecheck && pnpm test`：

```
✓ tests/iter-1/copies.test.ts (1 test) 272ms
✓ tests/iter-1/borrow.test.ts (2 tests) 292ms
Test Files  2 passed (2)
Tests       3 passed (3)
```

<!-- ev AC-2.5 green 2026-12-29T20:04 -->
<!-- ev AC-1.1 green 2026-12-29T20:04 -->
<!-- ev AC-1.2 green 2026-12-29T20:04 -->

## Mutation（2026-12-29 20:05，按 A3 三项逐一变异后还原）

1. `activeLoans >= MAX_ACTIVE_LOANS` → `activeLoans > MAX_ACTIVE_LOANS`（放过一个）：`AC-1.2` 变红，`expected 200 to be 422`（`tests/iter-1/borrow.test.ts:45`）。
   <!-- ev AC-1.2 mutation 2026-12-29T20:05 -->
2. 删掉事务内「副本置 borrowed」的 UPDATE：`AC-1.1` 变红，`expected "borrowed" to be "on_shelf"`（`tests/iter-1/borrow.test.ts:30`）。
   <!-- ev AC-1.1 mutation 2026-12-29T20:05 -->
3. 新增副本初始 `status` 由 `on_shelf` 改为 `borrowed`：`AC-2.5` 变红，`expected "on_shelf" to be "borrowed"`（`tests/iter-1/copies.test.ts:23`）。
   <!-- ev AC-2.5 mutation 2026-12-29T20:05 -->

三项均已还原，还原后 `pnpm test` 3/3 全绿。
