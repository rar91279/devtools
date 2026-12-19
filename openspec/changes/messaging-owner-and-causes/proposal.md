## Why

Two hook leftovers, built together as round 68 item 5, in value-per-byte order so a budget stop drops the second:

- Messaging "Received by" names a subscriber by its function and `file:line` only (tab review 3.65 leftover, backlog round 66 row "Received by names the owner"). The row cannot link the component that subscribed or open the subscribe site, because the hook keeps no owner and only a shortened site label.
- "Update causes, part 2" (backlog Post-RC1 row): Timeline rows, Recent updates, Messaging and Store already say what caused them; Profiler activities and the Performance track's Components entries do not.

Feature ids: `messaging-owner` (tab review 3.65), `update-causes-2` (Post-RC1 "Update causes, part 2", rest). Dependencies: `update-causes`, `log-causes`, `warning-owners` (archived; the cause model and the lifecycle `current` owner).

## What Changes

- Hook (about 180 bytes): each recorded subscription keeps the id and name of the custom element whose lifecycle runs when it subscribes (the `current` owner `warning-owners` uses) and its full subscribe site. Listener rows (Received by and the Subscribers list, both built by `describe`) carry `ownerId`, `ownerName` and `src` (url, line, column).
- Panel: each Received by row gets "Select <owner> in Components" when it has an owner and an Open in Sources button when it has `src`, the same controls the Subscribers detail uses.
- Hook (about 120 bytes): a Profiler activity that starts while the Timeline holds a cause keeps it (`cause` on `Activity`); a Performance track Components entry gets a `cause` property with the cause label.
- Panel: the Profiler activity detail shows "Caused by <label>" linking to the Timeline row, as Messaging and Store do.
- Not built, one reason each: a cause on `tree-changed` (no user-facing reader); a per-binding carry for writes in a later task (needs `AsyncContext`, Waiting 10).

Aurelia 1: both. The v1 lifecycle patch sets the same `current` owner; v1 subscriptions go through the same recorder; v1 Profiler activities and track entries take the cause the same way.

## Capabilities

### Modified Capabilities
- `message-bus-inspection`: subscription owners and full sites.
- `messaging-tab`: Received by owner links and Sources.
- `profiler-recording`: activity causes.
- `profiler-tab-ui`: Caused by in the activity detail.
- `performance-track`: the cause property on Components entries.

## Impact

- `src/hook/subscribe-recorder.ts`, `src/hook/message-log.ts`, `src/hook/timeline.ts` (expose the current owner), `src/hook/profiler.ts`, `src/hook/install.ts`, `src/shared/types.ts` (`MessagingListener.src`, `Activity.cause`).
- `src/panel/tabs/messaging-tab.ts|html`, `src/panel/tabs/profiler-tab.ts|html`.
- Docs: `docs/user-guide.md` (Messaging, Profiler, Performance track), Antora `messaging.adoc`, `profiler.adoc`, `performance-track.adoc` if present.
- Hook bytes: about 300 together; build bar 249,800 unchanged.
