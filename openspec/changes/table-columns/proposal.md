## Why

User requirement, verbatim (2026-12-17): "user should be able to change width and visibility of columns for tables of dev tools panes". Roadmap "Next: round 57", order 2; backlog "## Round 57" item 2. Feature ids: `timeline-tab-ui`, `services-tab`, `profiler-tab-ui`, `memory-tab`; the keyboard and saving pattern of `split-pane`. Depends on `update-causes` only in order (it settles the Timeline row first); no code dependency.

Every panel table with a header row has fixed column widths today (`timeline-tab.css` Time 84 px and Type 72 px, `profiler-tab.css` fixed `ch` tracks, `--wf-name-w: min(260px, 40cqw)`, plain `<table>` for the Profiler compare and Memory tables). Long component or service names are cut and columns a user does not need take space. Nothing can be resized or hidden except the `split-pane` divider.

## What Changes

- Timeline, Services, Profiler ranked list, Profiler compare table and Memory snapshot table: each column edge in the header gets a resize handle, and the header gets a "Columns" button (and the same menu on right-click of the header) with a checkbox per column and "Reset columns". The main column (Event, Service, Component, Measure) cannot be hidden.
- Profiler waterfall: the name column width only (a handle, no menu).
- Widths and hidden columns are saved per table through `readPref`/`writePref` and restored when DevTools opens again.
- Widths are CSS custom properties on the table container: a drag or a key changes one style, no row re-renders, the Timeline's virtual row height stays as it is.
- Handles are `role="separator"` with `aria-valuenow`; arrow keys step the width, Home resets it (as `split-pane`). Narrow layouts stay container queries; a hidden column stays hidden at every width.

Aurelia 1: panel UI only, the same tables show for Aurelia 1 apps; works the same.

## Capabilities

### New Capabilities
- `table-columns`: resizable and hideable columns of the panel tables.

## Impact

- New panel-only elements `src/panel/column-handle.ts|html|css` and `src/panel/column-menu.ts|html|css`, registered in `src/panel/main.ts`; `src/sidebar/preferences.ts` (`columnsPrefKey`, a parser).
- Headers and CSS of `timeline-tab`, `services-tab`, `profiler-tab`, `profiler-waterfall`, `memory-tab` (widths through `var(--col-<id>, <current default>)`, a `data-hidden-<id>` attribute or class per hidden column on the container).
- Unit tests for the elements and the saved preference; real-DevTools e2e for each table; guide and Antora text; docs screenshot of the Timeline.
- No hook change, no pre-hook change, no new dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is not touched.
