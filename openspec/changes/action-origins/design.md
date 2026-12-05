# Design

## Context

- `store.ts` replaces the store instance's `dispatch` with a wrapper that records `StoreActionRecord` and a Performance track span; the extension's own Dispatch calls `store.dispatch` from `install.ts`.
- `message-log.ts` records `MessageLogEntry` in the `publish` tap while Messaging records; the extension's Publish calls `ea.publish` from `messaging.ts`.
- `<stack-trace stack open open-in-editor>` (round 7) parses a raw stack with `src/shared/stack.ts`, lists frames as buttons and hides frames after the first few behind "… <n> more frames".
- `siteFromStack` skips hook, Aurelia package and `node_modules` frames.
- The Settings page groups are fields bound to shell prefs in `localStorage`; "Change buffer size" opens Settings focused on a field.

## Decisions

**D1 Setting.** Pref key `recordOrigins`, default `false`, shown only in the panel's Settings > General: checkbox "Record where actions and messages come from", hint "Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower.". The shell calls `setOriginCapture(on)` on connect, on reload and on change (as Flash components on update).

**D2 Capture.** One hook flag `captureOrigins`. In the dispatch wrapper and the publish tap, when on: `stack = trimStack(new Error().stack)` (drop the first line and the hook's own frames, keep 20 lines). While the extension's own Dispatch or Publish runs, a flag marks the record `origin: 'store-tab'` / `'messaging-tab'` instead of a stack.

**D3 Store detail.** A section "Dispatched from" after "Action payload": `<stack-trace>` with the record's stack, the app frame (first frame `siteFromStack` accepts) listed first; click opens Sources (workspace-first order), Shift+click the editor. Texts: origin `store-tab` -> "Dispatched from the Store tab."; no stack with the setting off -> "Turn on Record where actions and messages come from in Settings to see the code that dispatched this action." + link "Open Settings" (focuses the checkbox); no stack with the setting on -> "No stack trace: this action was recorded before the setting was on."; `@init` -> no section.

**D4 Messaging detail.** The same section "Published from" after "Payload", texts with "message" and "published": "Published from the Messaging tab.", "Turn on Record where actions and messages come from in Settings to see the code that published this message.", "No stack trace: this message was recorded before the setting was on.".

## Contracts (architecture §4)

- `StoreActionRecord.stack?: string; origin?: 'store-tab'`.
- `MessageLogEntry.stack?: string; origin?: 'messaging-tab'`.
- Hook method `setOriginCapture(on: boolean): true`.

## Aurelia 1 vs 2

Both: the Store tab supports `aurelia-store` (v1) and `@aurelia/state` (v2) through the same instance wrapper; Messaging records on both.

## Performance

Off: one flag check per dispatch or publish. On: one `Error` and a string slice; budget ≤ 0.05 ms per call on the fixture, measured in a unit test with 1,000 dispatches. Stacks stay in the existing ring buffers (Store log, message log), so memory is bounded by their caps (about 2 KB per record).

## Risks

- Dispatch from a promise callback: the stack ends at the microtask (no async stack); the user guide says so.
- Framework frames first: `<stack-trace>` lists the app frame first.
- Store logs that serialise records for export: `stack` is included in export; import ignores it.

## Out of scope

Async stacks, Timeline origins, action handler locations.
