## Why

The Store log says which action ran and what changed, and the Messaging log says which channel was published and who received it, but neither says which code sent it. In a large app the same action is dispatched from many places, and finding the caller means setting breakpoints by hand. The dispatch and publish taps run synchronously inside the caller, so one `new Error().stack` there names it; round 7's `<stack-trace>` already turns a stack into links to Sources and the editor (`backlog.md` deferred-round-3 #3).

Roadmap feature id: `action-origins` (roadmap "Next: round 9", item 4; architecture §15 R9-4).
Dependencies: `state-store-inspection` (dispatch tap), `message-bus-inspection` (publish tap and message log), `store-tab`, `messaging-tab`, `devtools-settings` (Settings page), round 7 `cross-panel-links` (`<stack-trace>`, `src/shared/stack.ts`); round 8 `timeline-store-links` (Store detail).

## What Changes

- New setting "Record where actions and messages come from" in Settings > General (panel), off by default.
- While on, each Store action and each published message keeps a stack trace (first 20 lines).
- The Store detail shows "Dispatched from" and the Messaging message detail "Published from" with clickable frames (Sources; Shift+click the editor).
- With the setting off, or for records made before it was on, the sections say why there is no stack and how to turn it on.
- Aurelia 1 and 2.

Out of scope: async stack stitching, origins for Timeline rows, `@aurelia/state` action handler locations.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: ADDED the origins setting.
- `state-store-inspection`: ADDED dispatch stacks.
- `store-tab`: ADDED "Dispatched from".
- `message-bus-inspection`: ADDED publish stacks.
- `messaging-tab`: ADDED "Published from".

## Impact

- Hook: `store.ts` (dispatch tap), `message-log.ts` (publish record), `install.ts` (`setOriginCapture(on)`, flag for the extension's own Dispatch and Publish).
- `types.ts`: `StoreActionRecord.stack?: string`, `StoreActionRecord.origin?: 'store-tab'`, `MessageLogEntry.stack?: string`, `MessageLogEntry.origin?: 'messaging-tab'`; hook API `setOriginCapture?(on: boolean): true`.
- `settings-page.ts|html`, `devtools-shell.ts` (pref `recordOrigins`, push on connect and change), `store-tab.ts|html`, `messaging-tab.ts|html`.
- Tests: `store` and `message-log` hook specs, `settings-page`, `store-tab`, `messaging-tab` unit specs; e2e `store-devtools.spec.ts`, `messaging-devtools.spec.ts`.
- No new dependency, no manifest change.
