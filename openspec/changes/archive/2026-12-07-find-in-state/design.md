# Design

## Context

The Store tab holds the selected row's state in the panel (`record.state`) and renders it with `toProperties` and `property-list`; expanded branches are kept in a path set (`expandedPaths`). The 1 MB budget measures the state's JSON text length ("Too large to compare (over 1 MB)."). Filter fields use the `filter-field` markup and a 150 ms debounce; tree search marks matches with the tree's match style. Contracts: architecture §4; no `types.ts` change, no hook call.

## Decisions

**D1 Field.** Above the State tree, under the Changes section: field "Find in state" (placeholder and aria-label "Find in state", title "Find keys and values in this state"), plain text, case-insensitive, 150 ms debounce. Escape clears it and restores the expansion from before the first character.

**D2 Matching.** `findInState(rows, text)` in `store-format.ts` takes the State tree rows `toProperties` built and returns copies of the rows whose key contains the text, or whose string, number, boolean or null value does (numbers and booleans as written, null as `null`), with their ancestors, expanded, and the count. At most 200 matches. Groups from `big-values-in-groups` that hold a match are opened.

**D3 Results.** While the field has text, the tree shows only matching rows and their ancestors, expanded; the matching key or value text is marked like a tree search match. A polite line under the field says "<n> matches" ("1 match"), "Showing the first 200 matches." when capped, or "No key or value matches "<text>"."

**D4 Size line.** `stateSizes(state)` gives the JSON length of the state and of each top-level key of an object state. Line under the field: "State size: <size>. Largest: <key> <size>, <key> <size>, <key> <size>." (fewer keys when the state has fewer; an array or primitive state shows only "State size: <size>."). Sizes: below 1024 "<n> B", below 1 MiB whole "<n> KB", else "<n.n> MB". Both lines follow the selected row and are hidden while the state is not kept or too large to show.

## Copy

- "Find in state" (title "Find keys and values in this state")
- "<n> matches", "1 match", "Showing the first 200 matches.", "No key or value matches "<text>"."
- "State size: 1.2 MB. Largest: entities 812 KB, users 120 KB, ui 3 KB." / "State size: 3 KB."

## Risks

`JSON.stringify` per top-level key on a large state runs once per selected row; it reuses the length the budget already computes for the whole state and computes the keys only when the row is selected.
