## Why

Deeper editing exploration (`docs/team/explore-round-21.md` §6) found four gaps in the inspector's editing, all on existing write paths:

- A `null` or `undefined` field can never be set: the hook marks only string, number and boolean rows `canEdit` (`setValueOnDebugInfo`, moving to `src/hook/debug-values.ts` in round 20). It is the most common "I want to set this" case (`selectedUser = null`).
- `evalHook` encodes every argument with `JSON.stringify` (`src/sidebar/sidebar-debug-host.ts:1758`), so editing a number to `Infinity`, `-Infinity` or `1e999` sets `null` in the page, `NaN` cannot be set, and a bigint would throw inside `commitEdit` and leave the row pending (read from the code, not reproduced).
- An invalid number on a number row is reverted without a message (`convertEditedValue`, `property-list.ts:520-548`).
- Custom attribute bindables are read-only (`inspector-view.html:169` has no `editable` binding), although the attribute has an `instanceId` and `setPropertyById` works for it.

Roadmap feature id: `editing-gaps` (roadmap "Next: round 21", item 3; backlog deferred-round-3 #9 slice A; architecture R21-3).

Dependencies: round 20 `hook-value-modules` (the `canEdit` rule in `src/hook/debug-values.ts`), round 14 `deep-editing` (`parseNewValue`, edit error line).

## What Changes

- Number and bigint arguments of hook calls are sent as JS source (`Infinity`, `-Infinity`, `NaN`, `-0`, `10n`); every other argument is unchanged.
- `null` and `undefined` rows are editable; their text is read as a number, `true`/`false`, `null`, JSON or else text. Empty input keeps the value.
- Invalid input on a number or boolean row shows "Couldn't set value: Enter a number" or "Couldn't set value: Enter true or false".
- Custom attribute bindables are editable unless the component is detached.
- Fixtures: the v2 `highlight` attribute shows its colour; one v2 and one v1 component get a `null` field shown as text.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: ADDED "Null and undefined values are editable", "Invalid typed input is reported", "Non-finite numbers reach the page".
- `component-inspector`: ADDED "Custom attribute bindables are editable".

## Impact

`src/sidebar/sidebar-debug-host.ts` (`evalHook`), `src/hook/debug-values.ts`, `src/sidebar/components/property-list.ts`, `src/sidebar/components/inspector-view.html`; tests `tests/sidebar-debug-host.spec.ts`, `tests/property-list.spec.ts`, the debug-values spec, `tests/inspector-view.spec.ts`; fixtures (v2 `highlight.ts`, one v2 and one v1 component); e2e on both fixtures; `docs/user-guide.md`. No new menu item, button, permission, dependency or pre-hook bytes.
