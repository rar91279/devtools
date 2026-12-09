# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). The hook keeps each record's state as JSON within `STATE_BUDGET` 8 MB and drops old states (`store.ts` `push` :156-174, `keepWithinBudget` :176-186, `keptState` :151), so a value cannot be read later for every row. The log row (`store-tab.html:95-114`) shows index, label, changes and time; state rows are a `property-list` (`store-tab.html:202`) with Copy and Log to console. `aurelia-store` (v1) and `@aurelia/state` (v2) both go through `push`. Preferences: `preferences.ts` `readPref`/`writePref` (extension `localStorage`, no `storage` permission).

## Decisions

**D1 Path.** A path is the property-list row's key path (`['cart', 'total']`, array indexes as numbers), stored as an array, shown joined with dots. One path per store (ASK USER default).

**D2 Dispatch.** Each store entry has `pin: PropertyKey[] | null`. In `push`, only when `pin` is set, the hook reads the path from the new `state` value (plain property reads, getters not invoked: a getter on the path gives "–"), makes a short preview (the existing value formatter, cut at 80 characters) and stores it as `pinned` on the record before pushing; a missing step gives `pinned: '–'`. Without a pin `push` reads nothing more than today (unit-pinned by a getter spy). The preview is a string; it is never counted against `STATE_BUDGET` and never the JSON.

**D3 Setting a pin.** New hook call `storePin(storeName, path | null)` sets the entry's `pin`; for every record that still has `keptState` it parses that state once and fills `pinned`; a record whose state was dropped gets `pinned` "not kept" (`null` on the record, the panel prints the words). `null` clears the pin and every record's `pinned`. It returns the records' `pinned` values for the panel to merge. Page-facing code inside `try`; a failing path read gives "–", never a thrown dispatch.

**D4 Panel.** `property-list` gains an optional `pin` callback bindable; when set, each state row offers **Pin in log** (aria-label "Pin <path> in the log") among its row actions. The log toolbar shows a chip "<path>" with **Unpin** (aria-label "Unpin <path>"). Each log row gets one `store-pinned` span after the label with the preview and `title` the full preview. Kept per origin and store name: `au-devtools.store-pin.<origin>` holds `{ [storeName]: path }` (ASK USER default); on open the panel calls `storePin` for the store's stored path.

**D5 Order.** Aurelia 1 first: unit and e2e on `aurelia-store`; then `@aurelia/state` (same `push`), e2e once.

## Risks

A dispatch-path change: gated on the pin, measured (Measurement). A path into a large array reads only the indexed element.

## Build notes

- D2: the path is read from the hook's own copy of the new state (the parsed JSON, or the sanitized value), never from the page object, so a page getter on the path runs no more often than without a pin (unit "No getter call for the pin"). Getters on the copy give "–".
- D2: `pinned` always sits in the record literal (`undefined` without a pin), and unpinning sets it to `undefined` instead of deleting it, so pinning adds no record shape to the per-push scans over the kept records.
- D3: `storePin` returns `{ ok: true }`; the panel reads the snapshot again (it carries `pin` and every record's `pinned`) instead of merging values. A path that is not a list of string or number keys is refused.
- D4: Pin in log is an item of the row's More actions menu (labelled "Pin <path> in the log"); the toolbar shows "Pinned <path>" with a × button labelled "Unpin <path>". The value sits after the label as a small pill, and the row's accessible name gains "<path> <value>". The tab reads the page origin once per page (`getPageUrl`); when it cannot be read, nothing is stored and the page's pin is left alone. A stored pin that the page does not take is set at most once per refresh, so a page that ignores it cannot start a loop.

## Measurement

Page dispatch cost, the RC1 method with a Store-dispatching button instead of the counter (500 clicks, median of 7, two runs, real DevTools with the panel open on the Store tab), v1 fixture: starting commit, the item with no pin (within noise), the item with a pin.

`STORE_PIN_MEASURE=1` runs it (`e2e/tests/store-pin-devtools.spec.ts`): 500 awaited `store.dispatch('toggleFilter')` per series, median of the last 7 of 9 series; the pin is set and cleared through the hook, the panel stays open on the Store tab.

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Starting commit `73fbdd5` | 52.3 ms | 47.9 ms | |
| Item, no pin | 48.1 / 56.2 ms | 43.1 / 49.2 ms | 54.9 / 73.3 ms |
| Item, pin `filter` | 46.3 / 45.7 ms | 43.3 / 46.6 ms | 68.4 / 60.6 ms |

Two runs of three cycles each (first / second). With and without a pin are within noise. Past about 20 000 dispatches both get slower together (run 3); a session that pins and unpins through the panel shows that slowdown one cycle earlier, with or without the pin, so it follows the session, not the pin. The hook's own share is small: a bun micro-benchmark of 500 pushes gives about 2 ms with or without a pin.

