## Context

Code read on HEAD `eb779897`.

- `src/hook/timeline.ts` holds `cause` while the Timeline records and exposes `cause()` (install passes it to the update highlighter as `cause: () => timeline.cause()`). A cause lasts until the next timer task, so microtasks of the causing task still see it.
- `src/hook/message-log.ts` `record` is the bus `publishTap`; in `patchBusOf` the tap runs before `recordPublish` pushes the publish row, so the cause read in `record` is the one around the publish, never the publish row itself.
- `src/hook/store.ts` records actions in a middleware registered `'after'` (`push(entry, action, state, origin)`); `@init`, `@attached`, `@import` and `@edit` are pushed by the hook itself.
- `src/panel/panel-app.ts` `showTimelineRow(rowId, t)` shows the row, or the moment when the buffer dropped it. Messaging and Store tabs reach the shell like the Store's `showTimelineAt`.

## Verify first

1. Aurelia 1 `aurelia-store` queues dispatches (`queueDispatch`, then `await` in its queue): check on the Aurelia 1 fixture that the middleware runs before the next timer task, so a click that dispatches gives the action the click's cause. If it does not, take the cause in the existing `queueDispatch` tap (where origins are taken) and carry it with the origin key; record which in Results.
2. Check that a store dispatch made in a recorded publish handler gets the publish as its cause with the click as `parent`.

## Decisions

**D1 Hook field.** `MessageLogDeps` and the store inspector deps get `cause?: () => UpdateCause | undefined`. `record` adds `...(c && { cause: c })` to the entry; the store `push` does the same for app actions only (not `@init`, `@attached`, `@import`, `@edit`). The cause object is shared, not copied (it is strings only and never mutated).

**D2 Panel line.** One line in each detail, after the existing origin lines: a `link-btn` "Caused by <label>" plus " ← <parent>" text, which calls `shell.showTimelineRow(cause.rowId, entry.t)`. Getters in the view-models (`causeText`, `causeParentText`), no logic in the templates. The Elements and Sources panes do not show these tabs, so there is no text-only variant.

**D3 Saved files.** Store and Messaging exports keep whatever fields the entries have; a loaded file's cause line shows as text, not a link (the Timeline rows of that session are not there).

## Results

- Verify first 1: on the Aurelia 1 fixture the `aurelia-store` 'after' middleware runs in microtasks of the click task, before the next timer task, so the queued `addTodo` gets the click's cause without a `queueDispatch` tap. Checked by the e2e "Messaging and Store show Caused by … on Aurelia 1".
- Verify first 2: `@aurelia/state` runs `dispatch` and its middlewares synchronously, so a dispatch in a recorded publish handler is recorded while the cause is "publish … ← click …". On `aurelia-store` the action is recorded after the handler returns; the outermost handler keeps the last cause of the task, which is the same publish cause. Checked by reading both stores and the Timeline's enter/leave code; no fixture dispatches inside a publish handler, so there is no e2e for it.
- Hook bytes: `build/hook.js` 247,006 → 247,110 (+104), under the 249,800 bar.
- D3 needed no code: neither tab loads saved files, so there is no text-only variant.
