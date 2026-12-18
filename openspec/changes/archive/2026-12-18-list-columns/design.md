## Context

Code read on HEAD `42aad847`.

- `src/panel/table-columns.ts` `TableColumns(table, main, columns)`: `style` (`--col-<id>: <px>px`), `hiddenClass` (`col-hidden-<id>`), `resize`, `toggle`, `reset`, saved under `columnsPrefKey(table)`. `column-handle` (`role="separator"`, arrows, Home) and `column-menu` (button and header right-click), both panel-only, registered in `src/panel/main.ts`. The Services header (`services-tab.html` lines 55-59) is the pattern to copy.
- `store-tab.html` rows `.store-row` (virtual list, `rendered.items`); `messaging-tab.html` `.timeline-row.messaging-message` (virtual) and `.timeline-row.messaging-listener`; `router-tab.html` `.router-history-row` (`.timeline-row layer-navigation`); `resources-tab.html` `tree-view` with `badgesOf(row)` badges ("local to …", count).
- Messaging and Router rows reuse `.timeline-row`, `.timeline-time` and `.timeline-title`; the Timeline's `--col-*` widths are set on the Timeline container, so they do not leak, but each new table sets its own variables on its own container.

## Decisions

**D1 Verify first (Resources).** Before any Resources edit: read `src/sidebar/components/tree-view.ts|html` and check whether a trailing column (the count badge in a fixed-width cell aligned across rows, hidden by a container class) can be added with an opt-in bindable that the Components tree does not set. If it needs a change to the tree row layout, indentation or virtualisation that the Components tree would see, do not build Resources: record "Resources keeps its list: <reason>" in the Results and the backlog Round 58 row, and the Resources part of the spec delta is removed before archiving. Store, Messaging and Router do not wait on D1.

**D2 Columns per table.** Table ids and columns (main first, defaults are today's widths):
- `store`: index "#", action "Action" (main), changes "Changes", time "Time". Pinned and the current marker stay inline in the Action cell.
- `messaging-messages`: time "Time", message "Message" (main), preview "Preview", delivered "Delivered".
- `messaging-subscribers`: subscriber "Subscriber" (main), kind "Kind" (bound and kind chips), owner "Owner".
- `router-history`: time "Time", id "Id", kind "Kind", path "Path" (main), extra "Details".
- `resources` (after D1): name "Name" (main, width only), count "On page".
Header labels use the Components-header text style; the header is `aria-hidden` labels plus the handles and the Columns button, as in Services, because the lists are `listbox`/`list`, not grids; row `aria-label`s stay as they are.

**D3 Widths without re-render.** Each cell gets `flex: 0 0 var(--col-<id>, <current width>)` (the main column flexes); the container binds `style.bind="columns.style"` and `class` with `columns.hiddenClass`; `.col-hidden-<id> .<cell>` is `display: none`. Virtual row heights (Store, Messaging) stay unchanged. Spacing in CSS uses `--space-*` tokens only (`tests/spacing.spec.ts`).

**D4 Narrow layouts.** The existing container queries keep working; a hidden column stays hidden at every width (as `table-columns`).

## Results

D1 (2026-12-18): Resources is buildable with no change to `tree-view`. `TreeBadge` already has `className`; the Resources count badge gets `resources-count`, and `resources-tab.css` gives `.resources-tree .resources-count` a fixed width pushed to the row end (`margin-left: auto`) plus `.col-hidden-count`. The Components tree never gets that class and the shared styles do not name it. Name is the main column and flexes; the handle on the On page edge sets how much room Name gets.

Store header cells use their own classes (`store-col-*`), because many e2e helpers read `#panel-store .store-label` and `.store-row`. Every Store row now renders a Changes cell (empty for `@init`) so the columns line up. Messaging, Router and Resources headers reuse the row cell classes, since every existing selector there is scoped to options, list items or the detail pane.

## Risks

- Store and Messaging virtual lists measure their row height once; the header must sit outside the scroll body so the measured row is a data row.
