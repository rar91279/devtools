## Context
`observeState` in `src/hook/v1.ts` already answers 'dirty' for an observer of either version that polls. The sketch walks the rendered controllers once and returns the ids with such an observer. New contract in architecture.md section 4: `getDirtyChecked(): string[] | HookCallError`.

## Verify first
- That the walk covers the same components as the tree, attributes and template controllers included.
- That `observersOf` runs no getter.
- The time for 2,000 components in the unit benchmark; it must stay under the tree read.

## Result
- The walk is `walkRendered` (routed and composed components included) and `walkV1Controllers`, so attributes and template controllers are covered. Hidden, cached rows never match: their bindings are unbound, so nothing polls.
- A test counts the getter's reads before and after the call: none is added.
- 2,000 components, unit benchmark (`DIRTY_BENCH=1`): 12 to 15 ms against 11 to 14 ms for the tree read, so about equal and not under it. The walk itself is the cost; the check adds 1 to 2 ms. Accepted, because it runs only while the word is in the field.
- 203 bytes in `hook.js`.

## Decisions
- A search word, not a button (UX expert): nothing new is visible, and it combines with the other words. It joins the one hint list.
- No polling. While the word is in the field the list is read again with the existing tree changes.
- No match: "No component has a dirty-checked property." Empty means hidden; there is no badge and no count elsewhere.
- The same answer after a tree change keeps the search object, so rows the user closed in the filtered tree stay closed.
- The top frame and every expanded iframe are asked, as for the tree.
- Not in the Elements pane, whose search is a drop-down of names.
