# Design

## Context

- `store.ts` replaces the store instance's `dispatch` with a wrapper that records `StoreActionRecord` and a Performance track span; the extension's own Dispatch calls `store.dispatch` from `install.ts`.
- `message-log.ts` records `MessageLogEntry` in the `publish` tap while Messaging records; the extension's Publish calls `ea.publish` from `messaging.ts`.
- `<stack-trace stack open open-in-editor>` (round 7) parses a raw stack with `src/shared/stack.ts`, lists frames as buttons and hides frames after the first few behind "… <n> more frames".
- `siteFromStack` skips hook, Aurelia package and `node_modules` frames.
- The Settings page groups are fields bound to shell prefs in `localStorage`; "Change buffer size" opens Settings focused on a field.

## Decisions

**D1 Setting.** Pref key `recordOrigins`, default `false`, shown only in the panel's Settings > General: checkbox "Record where actions and messages come from", hint "Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower.". The shell calls `setOriginCapture(on)` on connect, on reload and on change (as Flash components on update).

**D2 Capture.** `src/hook/origins.ts` holds one flag (`setOriginCapture`) and `take()`. In the dispatch wrapper and the publish tap, when on: `trimStack(new Error().stack)` keeps only frames with a URL that is neither the hook's own file nor `chrome-extension:` (the hook evaluated by DevTools has no URL), at most 20; `Error.stackTraceLimit` is raised to 30 for that one call. While the extension's own Dispatch or Publish runs (`runAs`), the record gets `origin: 'store-tab'` / `'messaging-tab'` instead of a stack, also while capture is off, because the mark costs nothing.

**D2a Pairing.** `@aurelia/state` hands its middlewares the dispatched action object, so the instance `dispatch` wrapper keys the origin by that object in a `WeakMap`. `aurelia-store` queues actions and runs middlewares later with a new `callingAction`; its `pipedActions[0].params` is the same array the instance's `queueDispatch` received, so the wrapper sits on `queueDispatch` (which `dispatch` and `pipe` both call) and keys by that array. Primitive actions get no origin. Capture turns off when DevTools closes and the devtools page re-applies the pref after every hook install.

**D3 Store detail.** A section "Dispatched from" after "Action payload": `<stack-trace>` with the record's stack, the app frame (first frame `siteFromStack` accepts) listed first; click opens Sources (workspace-first order), Shift+click the editor. Texts: origin `store-tab` -> "Dispatched from the Store tab."; no stack with the setting off -> "Turn on Record where actions and messages come from in Settings to see the code that dispatched this action." + link "Open Settings" (focuses the checkbox); no stack with the setting on -> "No stack trace: this action was recorded before the setting was on."; `@init` and the other entries the extension adds (`@attached`, `@import`, `@cleared`) -> no section. The section is a collapsible store section, open by default; the note helper `src/panel/tabs/origin-note.ts` is shared with Messaging, and `appFrameFirst` (with `FRAMEWORK_URL`, now in `src/shared/stack.ts`) puts the first app frame on top.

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
- Framework frames first: the app frame is moved to the top. In a production bundle that inlines the framework (the Aurelia 1 fixture bundles `aurelia-store` with the app) the framework frame cannot be told apart and stays first; the app frame is still listed.
- Store logs that serialise records for export: `stack` is included in export; import ignores it.

## Out of scope

Async stacks, Timeline origins, action handler locations.
