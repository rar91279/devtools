# Design

## Context

`push()` in `store.ts` copies the state with `JSON.stringify`/`JSON.parse`, diffs with `diffStates` against the current record and keeps `{ state, json }` per record, capped by count only. The panel already handles records without state (`stateNotKept`, "This store does not keep the state of past actions.") and pushes without state (`stateOmitted`, 64 KB push limit).

## Decisions

**D1 Budget.** Per store, `keptBytes` = sum of `json.length` of kept records. After a push, while `keptBytes > 8 * 1024 * 1024`, drop `state` and `json` of the oldest record after row 0 that still has them and mark it `stateDropped: true`. Row 0 and the newest record always keep their state. Constant `STATE_BUDGET = 8 MiB` (string length, not encoded bytes).

**D2 Too large.** When the new or the previous JSON is longer than `DIFF_LIMIT = 1 MiB`, skip `diffStates`; the record gets `tooLarge: true` and no `changes`. Identical JSON still gives `changes: 0` (string compare is cheap).

**D3 Pause.** Hook method `configureStoreLog({ recording: boolean })`, default recording. While paused the middleware returns before `copy`; `entry.current` follows the store through a cheap counter only, so Jump after Resume still works for kept rows. A new document starts recording again (as Messaging). Panel: button after "Dispatch…" and before "Clear", `aria-pressed`, words as Messaging.

**D4 UI.** A selected record with `stateDropped`: the state pane says "State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first."; Jump is disabled with the title "The state after this action was not kept" (existing words). `tooLarge`: the row's change count is left out and the State changes section says "Too large to compare (over 1 MB)."

## Copy

- Button: "Pause" / "Resume"; titles "Pause recording actions" / "Resume recording actions"; live region "Action recording paused" / "Action recording resumed".
- Dropped state: "State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first."
- Too large: "Too large to compare (over 1 MB)."

## Risks

Strings of non-ASCII text count once per UTF-16 unit, so the real memory differs; the budget is a guard, not an exact limit.
