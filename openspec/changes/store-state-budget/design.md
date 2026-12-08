# Design

## Context

HEAD `44e6b4e` (names binding, lines not). `store.ts`: `Kept extends StoreActionRecord { json }`; `copy(value)` returns `{ json, value: JSON.parse(json) }`; `push` stores `state: value` and `json`, counts changes with `diffStates(from.state, value)` unless `from.json === json` or either is over `DIFF_LIMIT`; the budget loop sums `json.length` over records and, oldest first (never `current`), clears `json`, deletes `state` and sets `stateDropped`; `SNAPSHOT_TAIL` (50) limits which records carry `state` in the snapshot; `getStoreState`, `storeRoot` and `storeJumpTo` read `record.state` or `record.json`. `stateOf(store)` already names the store's live state reader. `store-tab.ts`: `onActions` pushes records and splices the overflow after row 0; `hasState`, `fetchState` (one eval per index, cached in `fetched`), `stateOmitted`, `STATE_DROPPED`. `soak.spec.ts` `check(r, first)`.

## Decisions

**D1 Hook keeps the string.** `Kept` keeps `json` and no `state`. `push` parses only the new value it already has: the entry keeps `lastValue` (the parsed state of its newest record) for `diffStates(entry.lastValue, value)`, then replaces it. A helper `keptState(record)` parses `record.json` (empty → `not-kept`); `getStoreState` and `storeRoot` use it. One parsed record is cached (`{ index, value }`) so expanding several paths of the same old row parses once. Snapshot records are built with `keptState` for the tail only, as today. `copy` keeps its `{ json, value }` shape for the push path; `value` is no longer stored.

**D2 Panel keeps 50 states.** A module const `STATE_TAIL = 50` in `store-tab.ts` (same number as the hook's `SNAPSHOT_TAIL`). After each `onActions` batch, records older than the newest 50 (row 0 excepted) that have `state` lose it and get `stateOmitted = true` and their `fetched` entry is deleted. Selecting such a row runs `fetchState` (existing path, loading state shown). The selected row, its `prev` and the current row keep their state (the current one because Clear builds its row 0 from it). Time travel uses the hook's `json`, unchanged.

**D3 Soak baseline.** `check(r, lowest)` where `lowest` holds the smallest page and panel heap seen so far (updated before the check).

## Measurement

Before and after (RC1 QA method where timed): (M1) page `performance.memory.usedJSHeapSize` after 5000 dispatches of a 32 KB state on the v2 fixture with the Store tab open; (M2) panel heap with the Store tab open after the same; (M3) dispatch cost on a 1.5 MB state while recording (RC1: about 1.2 ms, median of 7).

## Risks

- One more eval when an old row is opened: the existing loading path covers it.
- Built differently (2026-12-08): there is no separate `lastValue`. After a jump the next push compares with the jumped-to record, not the newest one, so `push` reads `keptState(from)`; `push` stores its new value in the one-record cache, so the common case (from is the newest record) still parses nothing. `keptState(entry, record)` takes the entry because the cache lives there; callers check `stateDropped` first.
