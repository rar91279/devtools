## Context

Code read on HEAD `b0bf6480` (contracts: `docs/team/architecture.md` section 4; this change is panel UI only, no hook call, no new type in `src/shared/types.ts`). Current state measured by the Project Owner (backlog "## Round 57", "Column requirement, current state"):

- Timeline: `div.timeline-header` (`aria-hidden="true"`) with Time, Type, Event, Duration, Component over a virtual list (`ROW_PX` 20, `--row` read from CSS); flex widths in `timeline-tab.css`; a container query narrows it below 400 px.
- Services: a header row `services-row services-columns` (`aria-hidden`) with Service, Lifetime, Origin (only when `showOrigin`), Created over a listbox.
- Profiler ranked list: `ranked-row ranked-head` (`aria-hidden`), grid `minmax(80px, 1fr) 10ch 10ch 9ch` (one more track when grouped), narrower below 480 px.
- Profiler waterfall: `--wf-name-w: min(260px, 40cqw)` sets the name column and the zoomed width; the `col-resize` cursor on the ruler is range selection, not a column.
- Profiler compare table (`profiler-compare-table`: Component, Step, Before, After, Change) and Memory table (`memory-table`: Measure, one column per snapshot, Change): plain `<table>`.
- `split-pane`: `role="separator"`, arrow keys step, Home resets, ratio saved with `writePref(splitPrefKey(...))`.

## Decisions

**D1 Measure first (task 1), before any product edit.** On the built extension in real DevTools (v2 fixture, spare port): (a) a scripted drag of the Timeline's Event/Duration edge across 200 px with 500 rows rendered, prototype setting one custom property on the list container per `pointermove`: longest frame and whether any row re-renders (count Aurelia binding updates or `MutationObserver` records on the rows; expected none); the budget is one frame (16.7 ms) per move; (b) the same for the Services list at its largest fixture size and the Profiler ranked list; (c) whether `<table>` columns follow a custom property on `<col>` with `table-layout: fixed` in the compare and Memory tables without breaking their current auto widths. Record in Results; if (a) misses the budget, coalesce moves to one `requestAnimationFrame` write and measure again before going on.

**D2 Saved preference.** `columnsPrefKey(table) = 'au-devtools.columns.<table>'` in `preferences.ts`; the value is JSON `{ "w": { "<col>": px }, "h": ["<col>"] }`, read with `readPref` and a parser that drops unknown columns, non-finite widths and the main column from `h` (a bad value falls back to defaults). Tables: `timeline`, `services`, `profiler-ranked`, `profiler-waterfall`, `profiler-compare`, `memory`. Written on pointer up and on each key step, not on every move.

**D3 Widths.** Each table's CSS uses `var(--col-<id>, <today's default>)` for every resizable column, so with no saved width nothing changes. The view model sets the custom properties on the table container's `style` (one property per drag move); rows bind nothing new. Minimum width 4 ch, maximum the container width minus the main column's minimum; the main column takes the rest (flex `1fr` / auto), so it has no handle on its own right edge. The Timeline keeps `ROW_PX` and `--row`.

**D4 Handle.** Panel-only custom element `column-handle` (`src/panel/column-handle.ts|html|css`, registered in `src/panel/main.ts`): bindables `label` ("Type column width"), `value` (px), `min`, `max`, `default`, `change` callback. `role="separator"`, `aria-orientation="vertical"`, `aria-valuenow|min|max`, `tabindex="0"`; pointer drag with pointer capture; ArrowLeft/ArrowRight step 8 px (Shift 32 px), Home resets to the default; double click resets. Copied from `split-pane`'s keyboard logic, not shared with it (different axis and units).

**D5 Header accessibility.** The header rows are `aria-hidden` today; a hidden subtree cannot hold focusable handles. The header loses `aria-hidden`, its labels get `aria-hidden="true"` each (the rows already name their values), and the handles and the Columns button stay reachable with Tab. The `<table>` headers keep their `th`.

**D6 Column menu.** Panel-only custom element `column-menu` (`src/panel/column-menu.ts|html|css`): a "Columns" button in the Components-header button style at the right end of the header (not in `open-actions`), opening a `role="menu"` with one `menuitemcheckbox` per hideable column and a "Reset columns" item; keyboard and focus handling as the tab bar's "More tabs" menu (`tab-bar`). A `contextmenu` on the header opens the same menu at the pointer. Hidden columns are a class `col-hidden-<id>` on the container; CSS hides the header cell and the row cells with `display: none`, so rows do not re-render. The main column is listed checked and disabled. "Reset columns" clears widths and hidden columns of that table and writes the default preference.

**D7 Per table.** Timeline: handles on Time, Type, Duration, Component; menu for Time, Type, Duration, Component. Services: Lifetime, Origin, Created (Origin shows only when `showOrigin`; a hidden Origin stays hidden when it would show). Profiler ranked: Count (grouped only), Own time, Waiting, Requests. Profiler waterfall: name width only (`--wf-name-w` becomes `var(--col-name, min(260px, 40cqw))`), no menu. Profiler compare: Step, Before, After, Change. Memory: Measure width and the Change column in the menu; snapshot columns are data (removed with the existing snapshot actions), not hideable.

**D8 Narrow layouts.** The container queries stay; a narrow container may still hide more columns than the user did; a saved width larger than the container is clamped by `max` at render time and not written back.

**D9 Not done.** Columns for Store, Messaging, Resources and Router (no header rows; ASK USER 2); column reordering or sorting; plugin table columns; the settings page table; a global reset for all tables.

## New types

None in `src/shared/types.ts`. `ColumnPrefs { w: Record<string, number>; h: string[] }` lives in `preferences.ts`.

## Risks

- Removing `aria-hidden` from headers changes what screen readers announce; the labels stay hidden, only handles and the button are added (checked in task 6).
- A custom property per drag move restyles the list; D1 (a) measures it on 500 rows.

## Results

Measured 2026-12-18 on the built extension in real DevTools (headless Chromium, v2 fixture on 4192), with a scratch spec deleted afterwards. Each run set one custom property on the table container per animation frame for 200 frames, with a rule using `var(--col-<id>)` injected for the prototype, and forced style and layout after each write; a `MutationObserver` watched the rows.

- (a) Timeline, 500 rows in the buffer, 31 rows rendered: the write plus forced layout took 2.1 ms on average and 3.5 ms at most per move, well inside 16.7 ms; 0 mutations on the rows, so no row re-renders. No `requestAnimationFrame` coalescing is needed; D3 stands. Headless frames run at about 33 ms whatever the work, so the work time is the measure, not the frame interval.
- (b) Services, 11 rows: 0.8 ms on average, 1.3 ms at most. 264 mutations, the same 264 in a baseline run without the property, so they come from the list's own refresh, not from the width. Profiler ranked list: 0.6 ms on average, 6.2 ms at most (one first-write outlier), 0 mutations.
- (c) `<table>`: with `table-layout: fixed` and a width on `<col>` the column follows the property, but every column without a width then shares the rest equally, which breaks today's auto widths. With the default auto layout and `width: var(--col-<id>, auto)` on the header `th`, the column grows to the set width (91 px to 200 px) and a smaller width stops at the content's minimum (62 px for "attached"). **This changes D3 for the two tables:** the compare and Memory tables keep auto layout and set the width on the header `th`, with no `<col>` and no fixed layout; a handle widens a column, and narrowing stops at its content. D6 is unchanged. **Changed again by the e2e run:** in the compare table, which is 100% wide, auto layout spread a set width over the other columns (a 60 px drag gave 29 px). The compare table therefore uses `table-layout: fixed` with `ch` defaults on Step, Before, After and Change, and Component takes the rest, which is what D3 asks for. The Memory table is not full width, so its auto layout keeps a set Measure width exactly.
