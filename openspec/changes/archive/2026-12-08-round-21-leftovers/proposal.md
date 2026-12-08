## Why

Round 21 QA passed with no blocking defect (2748 unit, Playwright 549/549 first run, Aurelia 1 specs x3, soak 10 min, prehook 3753 bytes). It left eight open points, `backlog.md` "round-22 candidates" holds four user and QA findings, and the read-only performance and memory audit of 2026-12-07 (`docs/team/audit-perf-memory.md`) found that the hook keeps components and recording alive in the inspected app, also after DevTools closes. From the RC1 view these matter to users or to test reliability:

- The hook keeps every inspected value, view-model and controller in `debugValueLookup` forever (audit F1), keeps one registry entry per controller it ever named (F6) and up to 20 strong binding references per component in the Track updates ring (F17). Pages leak because of the extension, and Check for leaks can report a component the extension itself holds.
- After the panel was opened once, the message log and the store log keep recording on every publish and dispatch until reload, also with DevTools closed (F2).
- A `null` row edited to `undefined` stores the text "undefined" (QA open 4).
- Aurelia 1 `items[0]` gets no value in the Template section: `evaluateAstNode` knows only Aurelia 2 literal node names (QA open 3).
- Check match splits the path by counting pattern segments, so an optional or star param in an Aurelia 1 parent route puts the wrong part in "Redirects to …" and "no route in … matches …" (QA open 5).
- Internals > Definition says "Has slots: No" next to an `au-slot` child (backlog candidate 1): the value is right (shadow DOM `<slot>` only), the label misleads.
- Messaging Subscribers counts change only after Refresh (backlog candidate 2).
- The dimmed Scope chain frames, the "Reached only with $parent" divider and the `with` frame label have unit tests only (QA open 6); the v2 fixture's `?scopes` page already shows all three.
- Round 21's Senior Engineer review tasks (and `round-20-leftovers` 6.4) are unticked although the reviews ran (QA open 1).

Roadmap feature id: `round-21-leftovers` (roadmap "Next: round 22", item 1, built first; architecture §28 R22-1; `closeout-round-22.md` #1 and #124-#158).
Dependencies: round 21 built and QA-verified. Audit F3, F5, F9, F15 and the forwarding get/set pairs go to round 22 item 3 `review-nits`.

Left out of this change (decisions in `closeout-round-22.md`, rows #124-#158):
- QA open 2 and backlog candidate 4 (a)-(c), Aurelia 1 repeat frames and `{ nodeId }` start, v2 Elements binding-context item: documented limits with `shortcut:` notes and user-guide text; Post-RC1. Candidate 4 (d) is done (no `_normalizedItems` in `src`).
- QA open 7, soak heap baseline: sensitivity, not reliability; Post-RC1.
- QA open 8, archiving: round 22 item 10 `openspec-closeout`.
- Backlog candidate 3, Router test 15: not reproduced in 93 runs; won't do, the RC1 QA full run is the watch.
- Audit F4, F7, F8, F10-F14, F16, F18 and the other idiomatic-only items: Post-RC1 (table at the end of `audit-perf-memory.md`).

## What Changes

- Hook: inspected values are kept for the last 16 components read, with stable ids per owner and name, and dropped for removed components when Check for leaks collects; instance ids are released after garbage collection; the Track updates ring holds bindings weakly.
- Hook: the DevTools-closed handler turns the message log and the store log off; the Store tab turns its log back on when it reads a snapshot (Messaging already does on its poll).
- Editing: the word `undefined` on a `null` or `undefined` row sets `undefined`.
- Template values: Aurelia 1 literal nodes (`LiteralPrimitive`, `LiteralString`) evaluate.
- Check match: the hook keeps `rest` on an Aurelia 1 level that has a `child`; the panel splits the path with it.
- Definition row "Has slots" becomes "Native <slot>" with a title.
- Messaging Subscribers counts follow publishes while the sub-tab is visible and recording.
- E2E: Scope chain `with` frame, divider and dimmed frames on `?scopes`.
- Bookkeeping: review tasks ticked.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: MODIFIED "Definition section" (row label); ADDED "Aurelia 1 literal keys in template values".
- `component-live-state`: ADDED "The word undefined".
- `messaging-tab`: ADDED "Live subscriber counts".
- `panel-router-tab`: ADDED "Check match splits by what the parent matched".
- `leak-check`: ADDED "The extension keeps no removed component".
- `message-bus-inspection`: ADDED "Message log stops when DevTools closes".
- `state-store-inspection`: ADDED "Store log stops when DevTools closes".

## Impact

`src/hook/debug-values.ts`, `install.ts`, `updates.ts`, `expression.ts`, `router.ts`, `leaks.ts` (or the leak-check entry in `install.ts`), `src/panel/tabs/store-tab.ts`, `messaging-tab.ts`, `router-tab.ts`, `src/sidebar/components/property-list.ts`, `inspector-view.ts`; their unit tests; `e2e/tests/scope-chain-devtools.spec.ts`, `leak-check-devtools.spec.ts`; user guide (Definition row, null and undefined editing, Messaging Subscribers) and the matching Antora pages; the round 21 change task lists and `round-20-leftovers/tasks.md`. No permission, no dependency, no pre-hook bytes, no fixture change.
