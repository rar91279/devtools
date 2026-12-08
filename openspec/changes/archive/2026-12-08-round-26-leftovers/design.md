# Design

## Context

HEAD `6eca505` (names binding, lines not).

- `components-tab.ts` `attaching` subscribes to tree-changed and calls `loadComponentTree()` once. `loadComponentTree` treats an answer as "answered" when it is not null, not a hook error and has at least one app; otherwise it re-schedules only while `navigationRetries > 0`, which only `onPageNavigated` sets (`NAVIGATION_RETRIES` = 20, `NAVIGATION_RETRY_MS` = 500, `navigation-retry.ts`). A `null` answer sets the error "DevTools hook not available".
- The hook's tree observer emits `tree-changed` only for a diff against its previous collect; the tree it collects first (for example at install, or at the panel's first read) emits nothing. So when the panel's first eval runs before the hook answers, and the hook then collects all components at once, no event tells the panel to read again.
- Round 26 QA (row-wait diagnostics, `e2e/helpers/row-wait.ts` with the Components tab state from `4d2ee04`): hook had 28 components, panel had no rows, 0 tree-changed events in 15 s. Round 25's loop (`v1-row-flake-devtools.spec.ts`, `ROW_LOOP=1`) found 0 in 126 because it waited for the hook before opening the panel in most cases.

## Decisions

**D1 Reproduce first.** Task 1.1 extends the `ROW_LOOP=1` loop with a case that opens the panel as soon as the page navigates (before the hook answers) and records, per miss, the Components tab state (error text, `looking`, `busy`, app count) and the hook tree. The design records which state the misses show (expected: the error "DevTools hook not available" or no app) before the fix is written. If none shows in 75 + 25 panels, the fix still ships, because the code path (an unanswered first read is never retried) is visible in the source and unit-tested; the loop count is recorded as "not reproduced".

**D2 One retry rule.** `attaching` arms the same budget the navigation path uses (`this.navigationRetries = NAVIGATION_RETRIES`) before its first `loadComponentTree()`. Nothing else changes: the first answer resets the budget to 0, a page without Aurelia stops after 20 reads (10 s) and shows today's empty or error state, tree-changed events and navigations keep working. While retrying, the tab shows the existing "Looking for Aurelia…" state, not the error, because the error is only set once the budget is spent (today's navigation behaviour). Why not a hook-side event: the hook's first collect cannot know whether a panel read already missed, and a panel-side rule needs no hook or pre-hook byte.

**D3 Alt+C pressed once.** The e2e waits for `document.hasFocus()` in the panel frame (poll, 5 s) after focusing `#tab-messaging`, then presses Alt+C once and asserts the switch. Task 2.1 runs it 20 times; a miss with focus held is a product defect: the cause is looked for in the panel's key handler (`panel-app.ts` shortcuts) and fixed with a failing unit test first.

**D4 Store records per click.** Task 3.1 counts, on the v1 fixture with the Store tab recording, records after 1, 10 and 100 clicks of the counter's store button from a cleared log, and the fixture's dispatches in the same run. Equal counts: no change, the 500 records were the buffer cap filled by the soak's other actions; the result goes into this file. More records than dispatches: the duplicate's cause is fixed with a failing unit test first.

## Measurement

Not a recording path. Missing rows in the D1 loop before and after; Alt+C one-press passes in 20 runs; Store records per dispatch.

## Results

**D1 before (`d63e693` build, loop from `f0974ab`):** 0 missing in 100 panels (25 each: opened on `/about`, about link clicked as the panel opens, opened after the about link, opened as the page navigates), and 0 in 25 more of the new case at CPU throttle 4. Not reproduced; the fix ships on the source path and its unit tests, as D1 allows.

**D1 after (fix build):** 0 missing in 125 panels: 25 each for three cases in one run; in that run the "opened after the about link" case stopped on an error before its count printed (output not kept), then ran alone twice, 0 in 50.

**D3:** focusing `#tab-messaging` once and then polling `document.hasFocus()` failed in 4 of 5 repeats (the panel frame did not get focus); focusing inside the poll, as the Services Alt+L test does, held focus every time. Then one Alt+C press switched the tab in 20 of 20 runs (`--repeat-each 20`). No product defect.

**D4:** v1 fixture, panel open on the Store tab, Add Todo clicked 1, 10 and 100 times (a throwaway spec, not kept): records `@init` + 1, + 11, + 111, each `addTodo`, equal to the fixture's `todos` length every time. One record per dispatch; the 500 records were the buffer cap filled by the run's dispatches. No change.

**Close (4.1):** `aurelia1-devtools` three runs: 37/38, 38/38, 38/38; the one failure ("v1 fixture plugins: i18n, Dialogs and Validation") then passed 5 of 5 alone and is not on the tree path. `panel-components-live`, `panel-components`, `panel` and `failed-activation-row-devtools` passed (the two `setTree` helpers zero the retry budget so an empty tree shows at once). Review (4.4): the retry left "Looking for components…" next to the error after the last read; fixed in `8a4a3da` with a unit test.

## Risks

- A page that never answers now shows "Looking for Aurelia…" for up to 10 s on open instead of an error at once; the same as after a navigation today.
