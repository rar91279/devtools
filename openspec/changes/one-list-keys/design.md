## Context
Read in code, not driven, says the audit. Each tab has its own `onListKeydown`; `property-list.ts` handles W, B, Alt+L, Enter, F2, Shift+F10 on a row.

## Verify first
- Drive each finding first with a unit test against HEAD and mark in the Results which were true.
- → on a value row must not collide with moving the caret or with the property list inside a tree.

## Decisions
- → on an open value goes to its first child, ← on a closed one or a leaf to its parent, as in trees.
- A read never changes the page: no key of the handler does more than select, open and move.
- Lists that load on selection select at once and load when the key rests, as Messaging does.
- `*` opens everything in the Profiler as in the trees; no new button.
- The old handlers go.

## Risks
- Virtual lists need the row in the document before it takes the focus.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
