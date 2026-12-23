## Context

HEAD `0ecfd033`, the same commit both CI runs tested, so the CI line numbers match HEAD. The failure text is in the run log (`gh run view 51187175765 -R rar91279/devtools --log`; read-only, never rerun or dispatch).

## Verify first

1. `agent-tools-devtools:155` (Aurelia 1): read `src/hook/agent-tools.ts:302` and `install.ts:1081`. Is the `devtoolstooldiscovery` listener added at hook install on Aurelia 1, or only after an Aurelia 1 app is found? Does `showPanel` return before the hook is installed in the page? If the test polls `runTool` before the hook exists and 10 s is the only bound, compare with the Aurelia 2 run and the round 88 `waitForHook` helper (`e2e/helpers/devtools-cdp.ts`). Write the cause here or "not proven".
2. `aurelia1-devtools:675`: read the Router tab's Go path (`router-tab.ts:913-931`) and the hook navigate (`src/hook/router.ts:419`). Does Go do nothing, or navigate before the Aurelia 1 router is configured, while the tab has not read the router yet? If so the test must wait for the Routes tree (for example the `(root)` row) before Go. Write the cause here or "not proven".
3. `performance-track-devtools:28`: confirm that the Settings dialog has its own status element and that another `[role=status]` (Store "0 actions") can come first in document order.
4. `table-columns-devtools:207-208`: confirm both read once after reopening.

### Results (developer, 2026-12-23)

1. Not proven. `installAgentTools` runs in `install()` for every app (`install.ts:1081`), so the listener exists as soon as hook.js ran. The earlier Aurelia 1 tests of the same file (`:38` calls `runTool` right after `showPanel` with no wait) passed in the same CI run, and the failing test polled 10 s, so the full hook was missing for 10 s, not late by a moment. Suspects the code does not prove: an install started before the navigation still in flight when the panel is shown (`devtools.ts` `installs` merges the later install into it), or `install()` throwing once on Aurelia 1. Recorded in `docs/team/backlog.md` "Round 91" with the CI message.
2. Proven, test-side. The Navigate field and Go exist only when the tab has read the router (`router-tab.html` `if.bind="isReady"`). The CDP `eval` helper (`e2e/helpers/devtools-cdp.ts`) returns `undefined` when the expression throws, so when the tab had not read the router yet, typing and Go were skipped without an error, and the URL stayed `/`. The spec now polls for the field first; the same pattern at `:776` got the same wait.
3. Corrected. There is no Settings status line: the panel has one shared live region (`panel-app.html:2`), and it is the first `[role=status]`. The "0 actions" came from the Store tab: all tabs mount at once, and a Store tab that mounted after the last `syncShownTabs` kept its default `active = true`, so its first load announced "0 actions" over "Aurelia performance track on" while Settings was open. That breaks the `store-tab` requirement "Load announcement on the selected tab". Fixed in product (D2): the Store tab takes `activeTab` and `settingsOpen` from the shell on activate, as the Timeline and i18n tabs do; unit tests first. The e2e helper stays as it is.
4. Confirmed: `:207` and `:208` read once; both now poll.

## Decisions

**D1 Proven fixes only.** 3 and 4 are fixed test-side: `announced` reads the Settings dialog's status line by its own selector; `:207` and `:208` become `expect.poll`. 1 and 2 are fixed only when Verify proves a cause; otherwise they are recorded in `docs/team/backlog.md` "Round 91" with the CI message, and QA runs them `--repeat-each=3` headless, `HEADED=1` and `SLOW=4`.

**D2 No product change by default.** If Verify 1 or 2 finds a product cause (for example Go dropped before the router is read), it gets a unit test first and a spec line; the UX expert checks any visible change.

**D3 Close 3.2.** The archived `tasks.md` of `e2e-flaky-causes` gets 3.2 ticked with: "CI 2026-12-22 on 0ecfd033: main 975 passed, 0 flaky, 36.1 min; old branch 971 passed, 4 flaky (agent-tools-devtools:155, aurelia1-devtools:675, performance-track-devtools:102, table-columns-devtools:152), handled in round 91 `e2e-ci-flakes`."

## Copy

None.

## Risks

- Unproven flakes stay; they are recorded, not hidden by longer timeouts.
