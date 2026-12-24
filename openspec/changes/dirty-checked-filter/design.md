## Context
`observeState` in `src/hook/v1.ts` already answers 'dirty' for an observer of either version that polls. The sketch walks the rendered controllers once and returns the ids with such an observer. New contract in architecture.md section 4: `getDirtyChecked(): string[] | HookCallError`.

## Verify first
- That the walk covers the same components as the tree, attributes and template controllers included.
- That `observersOf` runs no getter.
- The time for 2,000 components in the unit benchmark; it must stay under the tree read.

## Decisions
- A search word, not a button (UX expert): nothing new is visible, and it combines with the other words. It joins the one hint list.
- No polling. While the word is in the field the list is read again with the existing tree changes.
- No match: "No component has a dirty-checked property." Empty means hidden; there is no badge and no count elsewhere.
- Not in the Elements pane, whose search is a drop-down of names.
