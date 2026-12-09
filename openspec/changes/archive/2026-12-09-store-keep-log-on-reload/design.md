# Design

## Context

HEAD `23dcbff1` (names binding, lines not). `store-tab.ts` `onPageNavigated` (:542) empties `records`, `notes` and `fetched` and resets `paused`. `fetchState` (:760) keys fetched states by record `index`, which restarts at 0 on a new page. Rows are a `@computed` getter (:286) feeding the virtual list; `selected` (:366); the cap trims with `records.splice(1, overflow)` against `shell.timelineBufferSize` (:618-619; `records[0]` is the initial state). Round 29 added `StoreActionRecord.pinned` (`types.ts:767`) and per-site pins (`preferences.ts` `storePinKey` :99). Preferences go through `readPref`/`writePref` (extension `localStorage`).

## Decisions

**D1 Option.** Checkbox "Keep on reload" in the log toolbar, off by default, `preferences.ts` key `au-devtools.store-keep-on-reload` (the choice only). ASK USER default: panel memory only, lost when DevTools closes, Store log only.

**D2 Pages.** The tab keeps `page: number` (starts at 0). With the option on, `onPageNavigated` moves the current records into `earlier: { page, record }[]` instead of dropping them, pushes a divider `{ kind: 'divider', at: Date.now() }`, increments `page`, and then empties `records`/`notes` as today. `fetched` keys become `${page}:${index}`, so an earlier index 3 and a new index 3 keep separate states. With the option off, today's behaviour (everything emptied).

**D3 Rows.** The rows getter yields earlier rows, dividers and current rows in order; a divider renders "Page reloaded at HH:MM:SS" (local time, `toLocaleTimeString` with hours, minutes, seconds). An earlier row keeps its label, changes and pinned value.

**D4 Read-only.** One getter `selectedIsEarlier` disables Jump to state and Dispatch again and sets the title "From before the reload"; the detail pane shows a state only if it was already in `fetched`, else "State not kept (page reloaded)". No fetch for earlier rows (the page that held them is gone).

**D5 Cap and Clear.** The cap counts earlier rows, dividers and current rows and drops the oldest first (a divider left with no rows above it is dropped too). Clear empties earlier and current.

**D6 Order.** Aurelia 1 first (`aurelia-store`), then `@aurelia/state` (same panel code). First task checks that `onPageNavigated` fires before the new page's first snapshot on both fixtures.

No `types.ts` change (panel-local types); architecture §4 contracts unchanged.

## Measurement

Panel heap after 20 reloads with 50 dispatches each, option on against option off (bounded by the buffer), v1 fixture, before the last commit (task 5.2).

## Risks

The Store tab's selection and fetch keys change; the pinned-path and dispatch tests of round 29 must stay green.

## Findings

**D6 order (task 1.2).** The tab reads the new page only from `onPageNavigated`: it empties `records` there, `onActions` ignores pushes while `records` is empty, and the first snapshot comes from the `refresh` that `onPageNavigated` starts (with `NAVIGATION_RETRIES`). So the kept page is always moved before the new page's first snapshot or push. The e2e on both fixtures confirms it. On Aurelia 2 a click before the tab has re-read the new page (and so re-attached the middleware) shows as `@attached`, as without the option, so the e2e waits for the new `@init` first.

**Built as designed, with these details.**
- Selection is `(selectedPage, selectedIndex)`; row keys and `marks` are keyed by row key, because the same index stands on two pages.
- Each kept page holds its own records and notes; its divider is implied after it, so the cap drops a page and its divider together.
- Jump to state is shown disabled on an earlier row with the title "From before the reload"; Show in Timeline and state editing are hidden, and Log to console has no target.
- A new action does not move the selection off an earlier row.
- On a page with several stores, kept rows of another store are hidden while the picker shows a different store.
- `fetched` keys are `${page}:${index}`; a fetch that resolves after a reload only re-selects on its own page.
- A page left before its store was read (no rows) is not kept, so it adds no divider.
- The last 50 rows across the kept pages and the current page keep their states (plus the selected row, its previous, the current row and `@init`); older kept rows show "State not kept (page reloaded)". So keeping pages does not grow the held states past the 53 of a single page.
- When the cap drops the selected earlier row, the selection moves to the newest row of the current page; a new snapshot never reuses the index of an earlier selection on the current page.

## Results (tasks 1.1 and 5.2)

Panel heap after 20 reloads with 50 dispatches each, Aurelia 1 fixture, `STORE_KEEP_MEASURE=1`, after a forced GC:

| | Heap |
|---|---|
| Starting commit 871115f4 (no option) | 13.04 / 13.03 / 13.04 MB |
| This change, option off | 13.13 / 13.05 MB |
| This change, option on (kept log capped at the 500-row buffer) | 13.47 / 13.55 MB |

Option off is within noise of the starting commit; option on costs about 0.45 MB for a full 500-row kept log.
