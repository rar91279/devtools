## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 One test after the other: cause, unit test for a product fault, fix.
- [x] 1.3 Write for each of the six the cause, or what was ruled out, into Results.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: one line in `CHANGELOG.md` for each fault of the product, none for a test.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Each of the six ten times, alone and beside the other files of its shard, also with `SLOW=4`; on Linux in the container for the five seen there.
- [ ] 2.2 [e2e] The whole suite once without a retry that passes.

## Results

Built 2026-12-29. No browser test was run; QA repeats the six.

| Test | Cause | Change |
|---|---|---|
| `open-in-editor-devtools` "Shift+click in the picker" | fault of the product: *Pick* was pressed before the page had its catcher, so an early click went to the app | *Pick* is pressed, with strip and announcement, when the page answered. Unit tests in `panel-app.spec.ts`. The spec also waits for the outline, here and for the `if` |
| `exclude-rules-devtools` "rules after a reload" | two: the spec did not wait for Clear, so old rows could end its poll; and the product sent the settings after the hook, so a resumed recording could come between | hook, settings and streaming go in one evaluation, unit test in `devtools-panel.spec.ts`; the spec waits until the old rows are gone. The log fits both, it does not tell which one it was |
| `messaging-devtools` "a full page reload" | fault of the product: a read while the app starts lists it without subscriptions and ends the retries; the first `navigation-end` is over before anything listens | the tab reads again on `page-load`, unit test in `messaging-tab.spec.ts` |
| `aurelia1-devtools` "Close dialog and Record" | the spec: *Re-translate page* is disabled until the answer to *Record*, a click before that is lost (unit test in `i18n-tab.spec.ts`). No log is left, so it is not proven that this was the failure | the spec waits until the button is enabled |
| `plugins-devtools` "the component of an open dialog" | not proven. The lead (the slow check for dialogs) is not true for Aurelia 2: tried with the real `@aurelia/dialog`, the row goes about 100 ms after the dialog | none, row open in the backlog |
| `profiler` "Ctrl+E records only" | not proven. The button is mounted and shown when the key comes, tried in a rendered panel | none, row open in the backlog |

Bytes, unchanged: `hook.js` 258,454, `hook-plugins.js` 19,876, `hook-agents.js` 29,667, `prehook.js` 3,658. Lint, build and the touched unit tests are green.
