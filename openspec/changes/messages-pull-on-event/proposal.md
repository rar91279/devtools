## Why

An open Messages (or Subscribers) view evals `getMessageLog` in the inspected page every 500 ms even when nothing is published: about 120 evals a minute for nothing. Audit F18 (`docs/team/audit-perf-memory.md`).

Roadmap feature id: `messages-pull-on-event` (roadmap "Next: round 23", item 4; backlog #153). Dependencies: `store-state-budget` first (build order only); `list-render-cost` later edits `messaging-tab.ts` getters.

## What Changes

- Hook: the message log emits one `message-logged` stream event when it records a message and none is pending; the pending flag clears when `getMessageLog` runs, so a burst of publishes costs one event and one pull.
- Panel: the Messaging tab pulls `getMessageLog(sinceSeq)` when a `message-logged` event arrives, on activation, after a page navigation and after Clear or Resume. The 500 ms timer and `MESSAGE_POLL_MS` go. Subscribers keeps its round 22 snapshot re-read when a pull brings new messages.
- No visible change: messages still appear within a second of being published.

## v1 behaviour

Aurelia 1 messages go through the same message log; works as before.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `messaging-tab`: MODIFIED "Message recording" and "Live subscriber counts" (pull on notice instead of a 500 ms poll).
- `message-bus-inspection`: ADDED "Message-logged notice".

## Impact

`src/hook/message-log.ts`, `src/hook/install.ts` (pass `emit`), `src/shared/types.ts` (`HookEventKind` gains `message-logged`), `src/sidebar/devtools-shell.ts` (`onMessagesLogged`), `src/panel/tabs/messaging-tab.ts`; unit tests. No permission, dependency or pre-hook byte.
