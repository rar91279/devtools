## Context

Planned at HEAD `9cb18d86` in round 86 and not built (round cap). Re-checked at HEAD `55451711` for round 87: every point below still holds, except D-19 (the two bench specs already skip without `TREE_BENCH`, 4bd39b73), which is dropped. Built sizes at `55451711`: hook.js 259,291 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096.
- `package.json:35, 46-49`.
- `vite.config.mjs:46-55` `sizeBar`.
- `AGENTS.md` names `sidebar-app.css` for the colours and lacks the panel, sources, hook, hook-plugins and prehook folders.
- `design-constraints.md:24, 141, 146`.
- `docs/user-guide.md:3343-3349`.
- `agent-tools.ts:186-200` (element error, unknown action), `:221`, `:286`, `:292`.

## Verify first

1. Run `bun run test:e2e:headed --list` (it lists tests and runs none) to confirm the script still passes `--headed` without `HEADED`. Do not run tests.
2. Grep `e2e/tests` for `process.env.[A-Z_]+` and list every switch with its default and its spec.
3. `bun run build` and note the three sizes. The agent-tools change must keep hook.js under 259,900 together with round 87's other hook items (`round-86-followups` F2 at most +80).
4. Confirm the Chrome 136 rule from the Chrome blog post on remote debugging (default profile ignored without `--user-data-dir`) before writing it into the guide.

## Decisions

**X1** Scripts use `HEADED=1 bunx playwright …`. bun's script shell accepts the prefix on Windows.

**X2** `sizeBar` logs `<file> <size> / <max> bytes (<left> left)` from `generateBundle` when not in watch mode. In watch mode it calls `this.warn` over the bar.

**X3** Dropped: the bench specs already use `describe.skipIf(!process.env.TREE_BENCH)`. `e2e/README.md` lists `TREE_BENCH` with the other switches.

**X4** The agent tools change text only and add one error branch. If the bytes do not fit after items 0 and 1, the item keeps the descriptions and drops the iframe wording.

## Not done

- `.gitattributes` (ASK USER 2, default defer): it changes the line endings of 266 checked-out files on the next checkout, the user's uncommitted `timeline.adoc` included.
- CLAUDE.md's Build Output list (it lacks `hook-plugins.js`): the user's file, noted in the report.

## Verify results (round 87 developer)

1. `package.json` passed only `--headed` (and `--debug`); both e2e helpers choose `--headless=new` unless `HEADED` is set, so neither script showed a window. Confirmed by reading; the `--list` dry run is left to QA 3.1.
2. The e2e specs and helpers read 36 switches (`CI` aside); with `TREE_BENCH` from the unit benches all are in `e2e/README.md`, and `tests/devex.spec.ts` fails when a new one is missing. The real fixture ports are 4192 (Aurelia 2 dev build), 4174 (production build), 4175 (Aurelia 1) and 4193 (the dev-server spec's own Vite server).
3. Before this item (after items 0 and 1): hook.js 259,586, `hook-plugins.js` 16,707, pre-hook 3,714. The agent-tools change alone cost +138; folding the duplicated "Already recording" note into one helper and building the tree tool's node once won back 83, so the item adds +55 (hook.js 259,641, 359 left), iframe wording kept.
4. Confirmed on the Chrome blog ("Changes to remote debugging switches to improve security"): from Chrome 136, `--remote-debugging-port` and `--remote-debugging-pipe` are ignored on the default data directory and need `--user-data-dir` with another folder.

Build output: a production build now prints `hook.js 259,641 / 260,000 bytes (359 left)` and the same line for `hook-plugins.js` and `prehook.js`; a watch build is unminified and stays silent. `sizeBar` is a named export of `vite.config.mjs` so `tests/devex.spec.ts` can test it.
