# Design

## Context

HEAD `44e6b4e` (names binding, lines not). `message-log.ts` `createMessageLog(deps)`: `record` appends an entry while `recording`; `getMessageLog(since)` returns `{ entries, recording, dropped }`. `messaging-tab.ts`: `pollMessages` (one read in flight through `polling`, adds fresh entries newest first up to `MESSAGE_CAP`, turns recording back on when a new page has it off unless paused, re-reads the snapshot on Subscribers), then re-arms `pollTimer` with `MESSAGE_POLL_MS` while `live && isVisible && pollsLog`; `onTabActive` starts a pull. `devtools-shell.ts` routes stream kinds to listeners (`onTreeChanged`, `onTimelineRows`, `onStoreActions`). Architecture §4: push through the stream, pull through `inspectedWindow.eval`; this change uses both as they are. New `HookEventKind` `message-logged`, payload `{ seq: number }` (the newest recorded seq).

## Decisions

**D1 One notice per pull cycle.** `createMessageLog` gains `deps.emit?: (kind: 'message-logged', payload: { seq }) => void`. `record` sets `pending = true` and emits only when `pending` was false. `getMessageLog` sets `pending = false` before it reads. The stream itself drops events while streaming is off (panel and pane hidden), so a hidden panel gets nothing and pulls on activation.

**D2 Panel pulls on notice.** `DevtoolsShell.onMessagesLogged(listener)` next to `onStoreActions`. The Messaging tab subscribes while attached; a notice while `live && isVisible && pollsLog` calls `pollMessages()`. A notice that arrives during a pull sets `again`, and the pull runs once more when it ends. `pollMessages` no longer re-arms a timer; `stopPolling` and `pollTimer` go. Activation, navigation (existing `navigationTimer` path), Clear and Resume call `pollMessages()` once.

**D3 Recording after a new page.** A new page has recording off and emits nothing; the navigation pull finds `recording` off and turns it on (existing rule), so later publishes notify.

## Measurement

Before and after, panel open in real DevTools: (M1) `getMessageLog` evals during one idle minute with Messages visible (before about 120, after 0); (M2) time from a counter click to its row in Messages (median of 7; must stay under 1 s).

## Risks

- A lost notice would leave a message unread until the next one: `pending` clears only inside `getMessageLog`, so a notice is always followed by a pull that reads it; the `again` flag covers a notice during a pull.
