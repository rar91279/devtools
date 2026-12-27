## Context
Checked at HEAD: `JUMP_HINT`, `dblclick.trigger="jump(row.index)"` and Enter in `onLogKeydown` in the Store, `DISPATCHED_BY_FRAMEWORK` as a button with a tooltip. The handler of a template that dispatches is the action object itself.

## Verify first
- Backlog, open: "Dispatched from" says "a template binding" only when Aurelia is in files of its own. In a bundle the frames have the address of the app's script. Without a sure sign the new line must not claim it either.
- What "near" means today in `showMoment`, and whether the panel knows the rows of the Timeline while its tab is hidden.
- The exact handler text on both versions: `dispatch({ type: 'increment' })`, `{'type':'increment'}`.

## Decisions
- Near: a row within 1 s of the action.
- The link shows only while the Timeline does not record; while it records, the sentence is left out.
- The row name is changed only for an object with a text `type`; everything else stays.
- Alt+Enter does not get a jump.
- Enter moves on to the details with item 16.

## Risks
- An agent reads row names from the hook, not from the panel; it keeps the source text of the handler.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
