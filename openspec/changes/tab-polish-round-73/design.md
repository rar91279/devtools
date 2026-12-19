## Context

Code read on HEAD `19004d66`.

- M2: `memory-tab.html:49-55` `section.memory-creations` (`aria-labelledby`) with `h2.memory-section-title` "Where objects are created"; `memory-tab.css:83-90` sets `text-transform: uppercase`. The shared pattern is `section.section` + `button.section-header[aria-expanded]` + `span.disclosure` + `span.section-title` + `div.section-body` (`i18n-tab.html:77-83`, styles in `src/sidebar/styles/sections.css`). The section holds `role="status"` text (`creationsMessage`).
- M3: `memory-tab.html:33` puts `<column-menu>` inside `th.memory-measure`; `memory-tab.css:43-48` makes it `position: static; display: inline-flex`. Shared rule (`column-menu.css:36-47`): `column-menu` is absolute at the right of its parent, the parent gets `position: relative`. The other lists put it as the last child of their header row. The last header cell (Change) can be hidden (`col-hidden-change`), so it cannot host the button. The i18n Keys and Missing tables use the same inline pattern (`i18n-tab.css:106`); not in this row, recorded only.
- RT3: `router-tab.html:110` `span.history-extra` has no title; the row's title is `item.channel` (`router-tab.html:105`). `router-tab.css:218-225` cuts it with an ellipsis; the column width is user-resizable (`--col-extra`, default 30%).
- MS1: `messaging-tab.ts:936` `owner = ownerName ? '<name>' : site`; `messaging-tab.html:290` header span "Owner"; `messaging-tab.ts:419-423` `subscriberColumns` with `{ id: 'owner', label: 'Owner' }`; `column-menu.html:27` renders `${column.label}`. `ColumnSpec` objects are plain and observed by the menu's binding when their `label` changes.
- V1: `validation-tab.html:84` `<th title="Whether the field has validated once">Ran</th>`; cells read `yes`/`no`.

## Verify first

1. M3: the last header cell cannot host the button (Change can be hidden); check in Chrome that `.memory-table thead tr { position: relative }` with `column-menu` absolute (inside the first `th`, whose own `position: relative` from the shared `:has()` rule must be overridden with `position: static`) lands at the right end of the row. If Chrome does not position against the `tr`, wrap the table in `div.memory-table-wrap` (`position: relative`) and place `column-menu` there, absolute at top right with the header row height (`var(--row)`). Pick the one that also keeps the Measure column handle working.
2. MS1: confirm on the v2 and v1 fixtures which subscriber rows carry `ownerName` (round 68: subscribe inside a lifecycle or recorded handler), so the e2e knows whether the fixture shows "Owner" or "Subscribed at"; and confirm that assigning `subscriberColumns.columns[2].label` updates the open Columns menu (else bind the menu label through a getter on the tab).
3. M2: confirm no e2e or docs screenshot step reads `.memory-section-title` or `h2` in Memory (grep; `tests/memory-tab.spec.ts:287` reads `.memory-creations h2`).

## Decisions

**D1 M2 section.** `section.section.memory-creations[role=region][aria-label="Where objects are created"]` with `button.section-header[aria-expanded]` (disclosure, `section-title` "Where objects are created"), body `div.section-body` shown while `creationsOpen` (field, default `true`, not saved). `toggleCreations()` starting a recording sets `creationsOpen = true`. The `.memory-section-title` rule and `h2` go; `.memory-creations` keeps its top margin and divider if the shared `.section` border does not already give one.

**D2 M3 place.** Per Verify-first 1. The `.memory-table column-menu { position: static }` override goes; the shared absolute rule applies.

**D3 RT3 title.** `title.bind="item.extra"` on `span.history-extra` in rows. No width change: Details stays resizable and the user can widen it; the title gives the full text without a layout change.

**D4 MS1 header.** Getter `ownerKnown` = some shown row has `listener.ownerName`. Header span text `${ownerHeader}` ("Owner" or "Subscribed at"); after listeners load, set the owner column spec's `label` to the same word so the Columns menu matches. Rows keep their text (`<owner>` or the site). The column id stays `owner`, so saved widths and hidden state carry over.

**D5 V1 header.** "Validated", title unchanged. Cells keep `yes`/`no`.

## Byte budget

0 hook bytes; panel code only.
