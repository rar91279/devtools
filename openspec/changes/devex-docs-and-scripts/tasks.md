# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They never run Playwright (the `--list` dry run in Verify 1 runs no test). No dependency change. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4.

## 2. Build

- [x] 2.1 X1 scripts, `reload` note, unit workflow coverage step (X3 dropped: already gated by `TREE_BENCH`).
- [x] 2.2 X2 byte headroom print (unit for the plugin if it is exported, else check the build output).
- [x] 2.3 `e2e/README.md`, README Contributing, AGENTS.md pointer, design-constraints.md.
- [x] 2.4 User guide and Antora: agent set-up, detection troubleshooting.
- [x] 2.5 X4 agent tools (unit: an unknown action answers the error; `status` answers status).

## 3. QA

- [x] 3.1 QA: unit, lint, build (the sizes printed); agent-tools e2e on both fixtures; `bun run test:e2e:headed --list` shows the headed flag. Round 87 QA 2026-12-22: passed. Build prints the three byte lines; agent-tools-devtools passes on both fixtures headless, HEADED=1 and SLOW=4; bun run test:e2e:headed --list prints 'HEADED=1 bunx playwright test ... --headed --list', but on this Windows machine Bun has no bunx shim, so every bunx script (test:e2e too, not new) stops with 'command not found: bunx'; the same command with bun x lists 1,004 tests.
