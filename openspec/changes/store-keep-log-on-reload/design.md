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
