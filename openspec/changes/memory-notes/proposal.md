## Why

Round 83, user decision 2026-12-21: top finding 2.14 of `docs/team/tab-review-2026-12-21.md`. On most dev servers (not cross-origin isolated) the Memory table carries a paragraph about a Page memory row that is not there, and the creations empty state is a five-line note. Noise pass NM1, NM2 (`docs/team/backlog.md` "Round 83").

## What Changes

- NM1 The "Page memory is only reported on cross-origin isolated pages…" line under the table goes. On a page that is not isolated there is no Page memory row and nothing about it; on an isolated page the row is unchanged (its cells keep their titles).
- NM2 The creations empty state becomes two short sentences: "Record creations to see where Aurelia creates components, views, bindings and subscriptions, with their stacks." and "Recording slows the page until Stop. For the whole JavaScript heap, use Chrome's Memory panel." No second Record creations button: the toolbar button stays the one way in (noise rule; see ASK USER in the backlog).

## Capabilities

### Modified Capabilities
- `memory-tab`: page memory note, creation scope note, notes where they apply.

## Impact

`src/panel/tabs/memory-tab.ts|html`, `tests/memory-tab.spec.ts`, `e2e/tests/memory-devtools.spec.ts` and `memory-creations-devtools.spec.ts` texts, user guide and Antora Memory page. 0 hook bytes. Aurelia 1 and 2 alike.
