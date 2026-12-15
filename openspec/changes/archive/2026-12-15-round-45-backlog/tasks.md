# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181/5173. After changing a fixture, rebuild it (its build script, `dist` and `dist-prod` for v2) before e2e; normalise any fixture `bun.lock` so it has no `private-registry.example` URL. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook at most 3840 bytes, `hook.js` under 249,800 bytes; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished task.

## 1. Data flow own-property row (Aurelia 1 first)

- [x] 1.1 Re-grep the v1 fixture for a property read only inside a nested template-controller view (`stressOn`, design D2); if none, add one to the v1 fixture and rebuild it.
- [x] 1.2 Failing unit tests (`tests/reactivity*.spec.ts`) on v1 and v2 controller shapes: "Property read only inside a view", "Local of a view is no row", a nested view past `VIEW_CAP` stops without error.
- [x] 1.3 D1 in `buildDataFlow` (one walk sharing the `Flow` budget); 1.2 passes; existing reactivity unit tests pass.
- [x] 1.4 E2E "Aurelia 1 first" (v1 fixture, then v2), and the existing e2e that count or list Data flow rows (re-grep `e2e/tests` for "Data flow" and `flow-head`), 1 run each; the "Budget" e2e on both fixtures with numbers before and after in design Results.
- [x] 1.5 Guide and Antora: remove the limit "a property read only inside an `if` or `repeat` view has no row"; sync the delta spec into `openspec/specs/reactivity-section/spec.md`.

## 2. Watch and decisions (QA)

- [x] 2.1 In the round 45 full suite, count missed component rows: `failed-activation-row-devtools` (`broken-widget`) and the Aurelia 1 row waits (`e2e/helpers/row-wait.ts` prints the hook tree when a row never comes); record the counts in the backlog row; if 0, write "closing proposed to the user" there.
- [x] 2.2 Record in `docs/team/backlog.md` the outcome of every round 45 decision (the picked rows closed when their item passed QA; the others with their reason as planned) and add the manual-only rows to the round 45 checklist for the user: the screen-reader pass with Narrator (panel tabs, Elements pane, Sources pane, the new buttons' names), the real click on the Aurelia tab after "Open in Aurelia panel", and the question whether to close #151 and the missing-row watch.
- [x] 2.3 Fill design Results; `openspec validate round-45-backlog --strict`.
