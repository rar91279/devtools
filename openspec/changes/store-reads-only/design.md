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
**Verify first**
- **"A template binding" in a bundle:** the frames of Aurelia then have the address of the app's script, so the section lists them like frames of the app. The words and the new sentence show only when no frame of the stack is app code, so nothing is claimed there. A sure sign for a bundle was not found; the backlog row stays.
- **What near means:** `showMoment` takes the nearest row within 1,000 ms, also one that a layer or the filter hides. All tabs stay mounted, so the Store asks the Timeline tab itself (`hasRowNear`, the same limit).
- **Handler text:** both versions write an action object as `{'type':'increment'}`, without spaces. The Store of Aurelia 1 has no such templates; a method named `dispatch` reads `dispatch({'type':'increment'})`. Spaces and double quotes are understood too, for saved files.

**Built**
- **One sentence:** it stands in the shared stack list, below the frames, for both tabs. The list already knows whether a frame is app code. The tooltip `Record the Timeline to see the event that caused it.` is gone.
- **Focus:** the link goes away once the Timeline records, so the section's header takes the focus.
- **Enter** selects the focused row like the arrow keys; it matters only when the selected row is scrolled out of a long log.
- **Row name:** plain values may stand before `type`; with an object or a call before it, or a `type` that is not a text, the full text stays. The filter still finds the full text. `store.dispatch(…)` stays too, because it may be another object's method.
- **Also changed:** the title of the button Jump to state no longer ends with "(Enter)", and the long-log scenario of the Store spec says that Enter keeps the page. The list of shortcuts in Settings names the payload rows for Alt+L, as the guide does since `value-row-buttons`.

**Bytes, all unchanged:** hook.js 258,752, hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714.

Left out: Profiler, Updates and the Performance track still write the full handler, `click → {'type':'increment'}`; the item names only the rows of the Timeline. In the backlog.
