## Why

The Timeline renders every buffered row (up to 5000 rows of about 10 bindings each), and each append runs the repeat's identity diff over all of them; panel memory and append time grow with the buffer setting. The tree view already renders only a window of rows. Audit F13 (`docs/team/audit-perf-memory.md`) and the Timeline part of backlog #76, with the "re-measure rows on font change" part applied to both lists.

Roadmap feature id: `timeline-virtual-list` (roadmap "Next: round 23", item 6; backlog #148, #76 part). Dependencies: `list-render-cost` first (it caches `visibleItems`, which this change windows).

## What Changes

- Above 300 visible rows the Timeline list renders only the rows in its viewport plus 20 above and below, over one `aria-hidden` spacer that keeps the full scroll height, as `tree-view` does. At 300 rows or fewer it renders every row, as today.
- Keyboard moves, the roving tab stop, selection from another tab and "Show N new" scroll the target row into the window before focusing it.
- Each rendered option carries `aria-setsize` (visible count) and `aria-posinset`, so screen readers keep "n of m".
- Row height is read from the rendered row and re-measured when a row's size changes (font size, zoom), for the Timeline and the tree view.
- Visible change: the browser's own Ctrl+F in DevTools no longer finds Timeline rows that are scrolled out of view; the Filter box still finds all (user decision 2026-12-07, default yes). The user guide says so.

## v1 behaviour

Unchanged; the same panel code serves both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-tab-ui`: ADDED "Long Timeline renders a window of rows" and "Off-screen Timeline rows are reachable".
- `component-tree-ui`: ADDED "Rows re-measured when their size changes".

## Impact

`src/panel/tabs/timeline-tab.ts|html|css`, `src/sidebar/components/tree-view.ts` (re-measure; possibly a shared window helper in `src/sidebar/`), unit tests, e2e specs that read off-screen Timeline rows, user guide and Antora Timeline page (Ctrl+F sentence). No permission, dependency or pre-hook byte.
