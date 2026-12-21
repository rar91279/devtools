## Context

Read on HEAD `e90e8071`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714. Panel-side only.

At HEAD (all still open):
- Services: `services-tab.html:63` `onListKeydown`, `:83` detail `tabindex="-1"` with `onDetailKeydown`. Resources has only a tab-level `onKeydown` and `onFilterKeydown`.
- `router-tab.html:99` History is `role="list"`; rows are clicked (`selectHistory`).
- Inspector binding and controller rows are clickable `div`s; `.flow-head` is the `<button aria-expanded>` model.
- `creation-flame.html:9` kind chips are `aria-pressed` toggles that act as one choice.
- `profiler-tab.html:194` "Group by component" checkbox in its own row; `:224-225` region "Selected row" with an `h3` "Selected row".

## Verify first

1. Re-grep each place; skip what is already true and say so in the commit body.
2. Read Services `onListKeydown`/`onDetailKeydown` and reuse them for Resources by moving the shared part into the existing list helper module if one exists (`src/sidebar/` or `src/panel/` list keyboard helper); do not create a base class.
3. Check the Router History keyboard handler (`onHistoryKeydown`) keeps working with `role="option"` rows (arrow keys move `aria-selected` and the detail, as today).
4. Confirm the creation kinds are exclusive at HEAD (pressing one releases the other). If they are really multi-select, they stay chips and the design says so.

## Decisions

**D1 Reuse Services keyboard.** Enter from the list focuses the detail container (`tabindex="-1"`); Esc from the detail focuses the selected row. Same keys, same focus targets.

**D2 Listbox.** History list `role="listbox"` with `aria-label="Navigation history"`, rows `role="option"` with `aria-selected`; one row in the tab order (roving `tabindex`), as the Services list.

**D3 Expandable rows are buttons.** The row head becomes `<button type="button" aria-expanded>`; nested action buttons move out of the head button (no button inside a button), as in `.flow-head`.

**D4 Segmented group.** The existing Waterfall/Ranked markup (a `role="group"` of `text-btn` with `aria-pressed`) is reused for the creation kinds; the Group by component toggle is one `text-btn` with `aria-pressed` in the Ranked toolbar.

**D5 Profiler detail header.** First detail line becomes the heading (`h3`), then the muted "time · type" line, then the action row. "started N requests" is dropped when a "waits for <request>" line exists for the same request.

## Not done

- Other Profiler detail findings (3.36-3.39): round 82 with the Profiler small findings.
- Inspector binding detail trimming (3.8 second half: repeated Type and Mode): round 82 with the Inspector small findings.
