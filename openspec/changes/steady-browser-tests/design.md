## Context

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

| Test | Seen | Lead of the planner, not proven |
|---|---|---|
| `open-in-editor-devtools.spec.ts:410`: Pick stays pressed after a Shift+click | GitHub | `togglePicker` in `devtools-shell.ts` sets the pressed state **before** `await debugHost.startPicker()`. The test waits for the pressed state only, so the click can reach the page before its picker runs. The plugins spec waits for `au-devtools-overlay[data-component=…]` after the move. A strong lead |
| `exclude-rules-devtools.spec.ts:77`: one `click` row too many after a reload | GitHub | the rules reach the page by a call of its own (`setExcludeRules`, `src/devtools/devtools.ts`), the recording starts again by another. When the recording comes first, a user gets the row too: that would be a fault of the product |
| `messaging-devtools.spec.ts:143`: no row `counter:changed` within 10 s | GitHub | after a load Messaging asks 20 times every 500 ms (`NAVIGATION_RETRIES` in `messaging-tab.ts`), the same 10 s; look whether an early answer without channels ends the tries |
| `plugins-devtools.spec.ts:160`: `fixture-dialog` still in the tree 5 s after it closed | GitHub | `checkDialogs` in `src/hook/tree.ts` asks after 300, 900, 2,700 and 8,100 ms. A service that still lists the dialog at 3.9 s is asked again at 12 s: a user would see the row as long |
| `profiler.spec.ts:523`: the first Ctrl+E did nothing | own Linux run | the key is pressed right after the panel opened (`e2e/helpers/panel-bridge.ts`); look when the listener of the tab is there |
| `aurelia1-devtools.spec.ts:1271`: Close dialog and Record in the i18n tab | once on Windows | no log is left |

## Verify first

1. For each test: which state does the failing step need, and what shows it?
2. Rules and recording: what order do the two calls have after a reload, and can the hook record one event before the rules are there? A unit test with the order turned round.
3. Dialog: what does Aurelia do between the close and the removal from the list of its service, and what does the hook ask in between?
4. Messaging: every end of the loop of tries.
5. Whether Pick may be shown as pressed before the page picks. The word for the user is "Pick is on"; if the page needs longer, a click goes to the app. Then the state is wrong, not the test.
6. No browser test is run by the developer; QA repeats.

## Decisions

- A product fault first: what a test needs seconds for, a user waits for too.
- Six commits, or fewer when two have one cause, so QA can tell which helped.
- A new wait names the state it waits for.

## Risks

- A cause found by reading can be the wrong one. QA repeats each of the six; one that fails again is opened again with the new log.
