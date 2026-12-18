## Why

Round 57 gave Timeline rows and Recent updates a cause ("Caused by click button.save", "after click …"). The Messaging log and the Store log, the two other places that list what happened, still say nothing about it: a store action shows where it was dispatched from (with Record origins) but not which click or publish led to it. The cause is already held in the hook while the Timeline records, so carrying it into both logs costs a field each. This is the smallest useful slice of the backlog row "Update causes, part 2".

Feature id: `log-causes` (roadmap round 61 item 2; backlog Post-RC1 "Update causes, part 2", the Messaging log and store action parts). Dependencies: none (independent of `warning-owners`).

## What Changes

- The hook stores the held Timeline cause (`{ rowId, label, parent? }`, strings only) on each Messaging log entry and each recorded store action, taken when the message is published or the action recorded.
- Messaging message detail and the Store action detail show "Caused by <label>" (with " ← <parent>") as a link that shows the causing row in the Timeline tab through the existing `showTimelineRow`; with no cause the line is absent.
- Not built (rest of part 2): causes on profiler activities and `tree-changed`, and the per-binding carry (`handleChange`) for writes in a later task. Profiler activities already start at their interaction; the carry needs `AsyncContext` (Waiting 10) or a per-binding map.

Aurelia 1: the same; the publish tap and the store middleware are shared.

## Capabilities

### Modified Capabilities
- `messaging-tab`: message entries keep their cause and the detail links to it.
- `store-tab`: store actions keep their cause and the detail links to it.

## Impact

- `src/hook/message-log.ts`, `src/hook/store.ts`, `src/hook/install.ts` (pass `cause: () => timeline.cause()`), `src/shared/types.ts` (`cause?: UpdateCause` on `MessageLogEntry` and `StoreActionRecord`).
- `src/panel/tabs/messaging-tab.ts|html`, `src/panel/tabs/store-tab.ts|html` (one line each, shell `showTimelineRow`).
- Hook bytes: about 150; the build bar stays 249,800.
- `docs/user-guide.md` (Caused by, Messaging, Store), the Antora Timeline, Messaging and Store pages.
- No new dependency, permission, manifest change or pre-hook change.
