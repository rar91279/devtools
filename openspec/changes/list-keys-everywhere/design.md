## Context

`treeKeydown` and `detailKeydown` exist since round 98 and are used in Resources. Computed renders one `property-list` per getter (`inspector-view.html:176`).

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Drive each key with a test before changing it.
2. Which details panes already have `tabindex="-1"`.
3. How ↑ and ↓ find the next row in `property-list`, and the smallest way across several lists of one section.

## Decisions

- Reuse the shared handlers. No own handler in Components.
- An open value editor, menu or field keeps Esc for itself, then the details take it.
- In the narrow layout with one pane at a time the focus still moves to the pane that shows.
- In the Elements pane there is no tree; Esc stays with DevTools.

## Risks

- Enter on a row in Components may already mean something for the search (next match): only in the search field.
