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
**Verify first**, each driven with a unit test against the unchanged source:
- True: → and ← do nothing on a value row and Enter does nothing on an object that cannot be edited; no Enter and Esc between list and detail in Messaging, Store, Router, i18n, Validation, Plugins and the Profiler; the arrows of Router History only move the focus; PgUp and PgDn work only in the Timeline (a fixed 10 rows) and the Store; ↓ does not open the menu of the inspector header, `more-menu`, *Columns* and the app switcher; "Clear filter" leaves the focus behind in the Timeline, Messaging Subscribers and the Router ("Clear search").
- Also true, seen with the new code taken out (Problems) or read in code (Components).
- Not true: "Clear filter" of Resources, Services, Store, Messages and the inspector already went to the field, and Messaging never delayed a read, so there was nothing to copy for "load when the key rests".
- → does not collide with the caret: a row handles a key only when the row itself has the focus, so an open editor keeps it. No property list stands inside a tree row.

**Built**
- `src/sidebar/list-keys.ts` holds the keys; `src/panel/listbox.ts` and the handlers of the tabs are gone. A page is what the view shows, 10 rows where there is no layout.
- "At rest" follows `event.repeat`: a single press reads at once, a held key reads 150 ms after the last row (Router History, i18n, Services, Timeline).
- Trees keep "arrows move, Enter selects" and got PgUp and PgDn. In the waterfall Enter then goes to the details, and `*` opens every row.
- Enter and Space on an icon button inside a row stay with the button.
- Esc in a detail does not reach DevTools, which would open the Console drawer.
- i18n and the Profiler's Ranked list had no "Clear filter" in their no-match line and got it, since the requirement now names every list.

**Bytes**: hook.js 258,939, hook-plugins.js 19,917, hook-agents.js 29,941, prehook.js 3,714.

**Left out**: Enter in the Components tree only selects, as before; the inspector beside it is reached with Tab. The flame graph of Memory and the reactivity graph keep their own keys, as they are no lists.
