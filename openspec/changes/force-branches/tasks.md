# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [x] 1.1 On the starting commit: hook install time and page heap after install (`HOOK_MEASURE=1`), recording cost idle on both fixtures (RC1 method); numbers in `design.md` Results.
- [x] 1.2 Failing unit tests for the Restore path (D4): on Aurelia 2 and Aurelia 1 fakes, Restore of a forced `if` gives the binding's current value after the source changed while forced; record the path chosen in `design.md`.

## 2. Hook

- [x] 2.1 Failing unit tests: `switch` lists its case values (primitive and preview) and forces each; `promise` forced Rejected shows the `catch` view and no `unhandledrejection` reaches the page; Pending and Resolved; DevTools closing restores all forced controllers; a removed forced controller is not read during a leak check's second trip; a throwing `valueChanged` rethrows the page's error unchanged; the Aurelia 1 `if` path.
- [x] 2.2 `force-branches.ts`, `v1-force.ts`, wiring in `install.ts` and its DevTools-closed handler (D1-D6); add any `.deref()` to the `hook-weakref-sites` list with its reason.

## 3. Panel

- [x] 3.1 Failing rendered tests (`createFixture`): the Force line shows for `if`, `switch` and `promise` on Aurelia 2 and for `if` only on Aurelia 1; Restore is enabled only while forced; the tree row shows "forced" while forced.
- [x] 3.2 `inspector-view`, `sidebar-debug-host.ts`, the badge and shared styles (D7); `tests/spacing.spec.ts` and `tests/styles.spec.ts`.

## 4. E2E

- [x] 4.1 `force-branches-devtools.spec.ts`, v2 `?branches`: force the `promise` to Rejected, then Restore; force a `switch` case, then Restore; check the page DOM each time.
- [x] 4.2 v1 fixture: an `if` Show, Hide and Restore, three times; `aurelia1-hook` and `aurelia1-devtools` three times.
- [x] 4.3 The Elements pane shows the same Force line for the same component.

## 5. Docs and close

- [x] 5.1 Guide Components "Force a branch", Antora `components.adoc`, one screenshot via `e2e/docs/screenshots.spec.ts`.
- [x] 5.2 Re-measure 1.1; numbers in `design.md`.
- [x] 5.3 `openspec validate force-branches --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.5 `bun run build` so `dist/` is current.
