# Tasks

TDD: write the failing test or the baseline first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Page-facing code inside `try`, the page's error rethrown unchanged. Rebuild a changed fixture before e2e. When CSS changes, run `tests/spacing.spec.ts` and `tests/styles.spec.ts`.

## 1. Baseline

- [x] 1.1 On the starting commit: recording cost idle on both fixtures (RC1 method), hook install time and page heap (`HOOK_MEASURE=1`), `hook.js` bytes; numbers in `design.md`.

## 2. Row hints

- [x] 2.1 Failing unit test: a hinted plugin row's property carries `title` with the hint.
- [x] 2.2 `sections` maps `hint` to `title` (D1).

## 3. Close dialog

- [x] 3.1 Failing unit tests with fake services of both versions' shapes: the action lists open dialogs as `<order>. <Component>` with the topmost as value; picking one calls its `cancel`; no action with no dialog open; a closed dialog answers "That dialog is already closed"; a page error from `cancel` is rethrown unchanged.
- [x] 3.2 `dialogPlugin` action and `onAction` (D2).
- [x] 3.3 e2e: v2 `?plugins`, open the fixture dialog, Close dialog from the Plugins tab, the dialog is gone from the page; the same on the v1 fixture three times.

## 4. Missing keys

- [x] 4.1 Failing unit tests: the watch records a missing key once, ignores a present key and a key present only in the fallback, caps at 200 with "and N more"; Stop and `restoreI18nWatch()` leave the exact original `tr` (own property or none); the action label switches between "Watch missing keys" and "Stop watching".
- [x] 4.2 `i18nPlugin` watch, Stop and `restoreI18nWatch()`; the DevTools-closed handler calls it (D3).
- [x] 4.3 Fixtures: a `t` on a key missing from the resources, on the v2 `?plugins` page and on the v1 fixture; rebuild both.
- [x] 4.4 e2e: Watch missing keys, trigger the missing key, the "Missing keys" table shows it; Stop; v2 once, v1 three times. DevTools closing restores `tr` (page-side check after the DevTools target closes).
- [x] 4.5 Measured: `tr` cost per call with the watch on and off (1 000 calls, median of 7) on both fixtures; numbers in `design.md`.

## 5. Close

- [x] 5.1 Guide Plugins (hints, Close dialog, Watch missing keys) and Antora `plugins.adoc`.
- [x] 5.2 Re-measure 1.1 on the last commit, interleaved with the starting build; numbers in `design.md`.
- [x] 5.3 `openspec validate plugin-extras-a --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Ran in round 34; the actionable findings (an unbounded missing keys overflow and a watch that left its app) fixed in `ba1c45ff`; ticked at the archive.
- [x] 5.5 `bun run build` so `dist/` is current.
