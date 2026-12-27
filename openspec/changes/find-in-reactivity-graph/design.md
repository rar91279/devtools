## Context

The acceptance criteria 1 to 11 of `docs/team/round-99-assessment.md` apply. `search-row` has `beforeFind` and looks for `data-find`; the dialog has none. `redrawn()` overwrites the `class` attribute (`graph-canvas.ts:41`). `go()` opens a chain (`reactivity-graph.ts:242`).

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Ctrl+F today reaches the tab behind the modal dialog. Write that as a failing test.
2. Whether marks survive a redraw, and where to set them again.
3. Escape: editor, search field, details, graph. Write the order down.

## Decisions

- Search in the full name and the binding text of a box, never in values: they change while the user types, and a hidden value must not be findable.
- A step selects the box, keeps the zoom, lights its chain as a click does, and does not open the details; open details follow.
- Order of the steps: the order of the boxes, wrapping. Count "n matches", then "1 of n", or "No matches". No switch for regular expressions.
- Escape clears the text; in the empty field it goes back to the graph (and hides a row that the key opened); in the graph it closes it.
- In a chain only the drawn boxes are searched. "and n more" is never a match.
- The text is not remembered.

## Risks

- 26 px less height when DevTools is docked below.
- The mark must not look like the selection (magenta) and must be visible with forced colours.
