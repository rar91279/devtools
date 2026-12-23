## Context

HEAD `0ecfd033`, the same commit both CI runs tested, so the CI line numbers match HEAD. The failure text is in the run log (`gh run view 51187175765 -R rar91279/devtools --log`; read-only, never rerun or dispatch).

## Verify first

1. `agent-tools-devtools:155` (Aurelia 1): read `src/hook/agent-tools.ts:302` and `install.ts:1081`. Is the `devtoolstooldiscovery` listener added at hook install on Aurelia 1, or only after an Aurelia 1 app is found? Does `showPanel` return before the hook is installed in the page? If the test polls `runTool` before the hook exists and 10 s is the only bound, compare with the Aurelia 2 run and the round 88 `waitForHook` helper (`e2e/helpers/devtools-cdp.ts`). Write the cause here or "not proven".
2. `aurelia1-devtools:675`: read the Router tab's Go path (`router-tab.ts:913-931`) and the hook navigate (`src/hook/router.ts:419`). Does Go do nothing, or navigate before the Aurelia 1 router is configured, while the tab has not read the router yet? If so the test must wait for the Routes tree (for example the `(root)` row) before Go. Write the cause here or "not proven".
3. `performance-track-devtools:28`: confirm that the Settings dialog has its own status element and that another `[role=status]` (Store "0 actions") can come first in document order.
4. `table-columns-devtools:207-208`: confirm both read once after reopening.

## Decisions

**D1 Proven fixes only.** 3 and 4 are fixed test-side: `announced` reads the Settings dialog's status line by its own selector; `:207` and `:208` become `expect.poll`. 1 and 2 are fixed only when Verify proves a cause; otherwise they are recorded in `docs/team/backlog.md` "Round 91" with the CI message, and QA runs them `--repeat-each=3` headless, `HEADED=1` and `SLOW=4`.

**D2 No product change by default.** If Verify 1 or 2 finds a product cause (for example Go dropped before the router is read), it gets a unit test first and a spec line; the UX expert checks any visible change.

**D3 Close 3.2.** The archived `tasks.md` of `e2e-flaky-causes` gets 3.2 ticked with: "CI 2026-12-22 on 0ecfd033: main 975 passed, 0 flaky, 36.1 min; old branch 971 passed, 4 flaky (agent-tools-devtools:155, aurelia1-devtools:675, performance-track-devtools:102, table-columns-devtools:152), handled in round 91 `e2e-ci-flakes`."

## Copy

None.

## Risks

- Unproven flakes stay; they are recorded, not hidden by longer timeouts.
