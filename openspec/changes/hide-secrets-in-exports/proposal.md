## Why

Store Export, Profiler Save, the inspector's Export, Messaging Copy and a property row's Copy as JSON write whatever the app holds. An access token, a password field or an `Authorization` header in state then ends up in a file or a bug ticket. Redux DevTools and NgRx offer sanitizers for this (`tool-comparison-round-14.md`, "Hide secrets").

Roadmap feature id: `hide-secrets-in-exports` (roadmap "Next: round 24", item 4; closes backlog #111). Dependencies: after `store-lazy-state-rows` (`store-tab.ts`) and `element-value-reveal` (`property-list.ts`).

## What Changes

- Settings gains one field, "Hide values of keys matching": a case-insensitive pattern, default `password|passwd|secret|token|authorization|api[-_]?key|cookie|session`. Empty turns hiding off. An invalid pattern shows a message under the field and the last valid pattern stays in use.
- Every action that writes values out of DevTools replaces the value of each matching key with `"[hidden]"`: Store Export, Profiler Save, the inspector's Export, Messaging Copy and a property row's Copy as JSON.
- Values on screen stay visible (ASK USER default).

## v1 behaviour

Panel-side only; works on Aurelia 1 the same way.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: ADDED "Hide values setting" and "Files and clipboard hide matching keys".

## Impact

New `src/shared/hide-secrets.ts` (`hideSecrets` replacer and pattern parse), `src/sidebar/preferences.ts` (pref key), the Settings page (`settings-page.ts|html`), `src/panel/tabs/store-tab.ts` (Export), `src/panel/profile-file.ts` (`saveProfileFile`), `src/sidebar/components/inspector-view.ts` (Export), `src/panel/tabs/messaging-tab.ts` (Copy), `src/sidebar/components/property-list.ts` (Copy as JSON); unit and e2e tests; user guide. No hook change, permission, dependency or pre-hook byte.
