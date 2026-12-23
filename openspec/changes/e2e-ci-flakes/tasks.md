# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. GitHub Actions is read-only (`gh run list/view -R rar91279/devtools`). 0 hook bytes. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; results in design.md.

## 2. Build

- [x] 2.1 `performance-track-devtools.spec.ts`: `announced` reads the Settings dialog's own status line. Changed by Verify 3: there is one live region; the cause was the Store tab announcing while mounted behind Settings, fixed in `store-tab.ts` (a38461df).
- [x] 2.2 `table-columns-devtools.spec.ts`: the reads at `:207` and `:208` poll.
- [x] 2.3 `agent-tools-devtools:155` and `aurelia1-devtools:675`: fix what Verify 1 and 2 prove (unit first for a product cause); otherwise a backlog row each with the CI message. `:675` fixed test-side (wait for the Navigate field); `:155` not proven, backlog row.
- [x] 2.4 Tick `e2e-flaky-causes` task 3.2 in `openspec/changes/archive/2026-12-22-e2e-flaky-causes/tasks.md` (design D3).

## 3. QA

- [ ] 3.1 QA: the four specs headless `--repeat-each=3`, `HEADED=1` and `SLOW=4`; ponytail review.
