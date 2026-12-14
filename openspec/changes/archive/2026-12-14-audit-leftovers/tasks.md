# Tasks

TDD: the failing test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`) and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook unchanged (3753 bytes, at most 3840); `hook.js` under its bar; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Aurelia 1 first where a check runs on a fixture. Commit each finished group.

## 1. Audit 17: ports from other tabs

- [x] 1.1 Failing unit test: an `onConnect` port with another `sender.tab.id` (and one without `tab`) triggers no `inspectedWindow.eval`; a port from the inspected tab still runs the presence check.
- [x] 1.2 D1 in `src/devtools/devtools.ts`; 1.1 passes; the existing devtools unit tests still pass.

## 2. Audit 19: bounded maps

- [x] 2.1 Failing unit tests (components tab): 50 trees of new ids leave only the last tree's parents; a detached selected component keeps its chain and "Select parent" selects `app`; a navigation forgets every parent.
- [x] 2.2 D2 in `src/panel/tabs/components-tab.ts`; 2.1 passes; the stale-header and Select parent tests still pass.
- [x] 2.3 Failing unit tests (message log): 1001 names keep 1000 and drop the first; `clear()` empties `statsFor`.
- [x] 2.4 D3 in `src/hook/message-log.ts`; 2.3 passes; `tests/hook-messaging*.spec.ts` still pass.

## 3. Audit 20: constant-time warnings

- [x] 3.1 Failing unit tests: a repeat in a 5000-row buffer moves the row to the end with `count: 2` and does not call `Array.prototype.indexOf`/`splice` on the buffer (spy, or assert the buffer is a `Map`); a trimmed warning starts again at `count: 1`; the existing "Repeated warning" and ring-buffer tests pass unchanged.
- [x] 3.2 D4 in `src/hook/timeline.ts`; 3.1 passes.
- [x] 3.3 e2e once: the Timeline warnings spec on the Aurelia 1 fixture, then Aurelia 2 (re-grep its file name).

## 4. Close

- [x] 4.1 Guide Messaging: Clear also resets the "N published" badges; the Antora Messaging page the same.
- [x] 4.2 `openspec validate audit-leftovers --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 4.4 `bun run build`; `dist/build/prehook.js` at most 3840 bytes; `dist/build/hook.js` under the bar; results in `design.md`.
