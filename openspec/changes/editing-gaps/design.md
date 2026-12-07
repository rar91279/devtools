# Design

## Context

- Write path: `property-list` `commitEdit` → writer → `debugHost.setPropertyById` → hook `watch.ts:58-73`: `$observers[name].setValue(value)` when present, else assignment. Aurelia 2 bindables get observers with coercion (runtime-html index.dev.mjs:5616-5660), and the framework itself writes bindables through `$observers[to].setValue` (3519-3520). Aurelia 1 bindables are prototype accessors that call the observer (aurelia-templating.js:394-413, 429); plain observed fields become instance accessors (aurelia-binding.js:3787-3800). Nested edits go through `property-path.ts` unchanged.
- `canEdit` starts false and is set for string, number and boolean only (install.ts:2943, 2990-2997 before round 20); `isEditableType` (`property-list.ts:7-9`) honours `canEdit: false`. Date, RegExp and URL rows are never editable (spec component-inspector).
- `parseNewValue` (`property-list.ts:512`): number, `true`, `false`, `null`, JSON object/array, quoted string, else text. Placeholder copy of Add item: "Number, true, false, null, text or JSON".
- `evalHook` (`sidebar-debug-host.ts:1752-1761`) builds `hook.method(<JSON.stringify(arg)>, …)`.

## Decisions

**D1 Argument encoding.** In `evalHook`, a top-level argument that is a number is written as `Infinity`, `-Infinity`, `NaN` or `-0` when it is one of those, else as today; a bigint as `<n>n`; every other argument with `JSON.stringify`, byte-identical. Nested values inside objects are not changed (no hook call takes a non-finite number nested).

**D2 Number input.** `convertEditedValue('number', text)` accepts `NaN`, `Infinity`, `-Infinity` (via `Number(text)`, rejecting empty and non-numeric text). A rejected text keeps the row in edit with the existing edit error line: "Couldn't set value: Enter a number". Boolean rows accept `true`/`false` only, else "Couldn't set value: Enter true or false".

**D3 Null and undefined.** The hook's `canEdit` rule adds `null` and `undefined`. In property-list, editing a row whose type is `null` or `undefined` reads its text with `parseNewValue`; empty input keeps the value. The editor placeholder on such a row is "Number, true, false, null, text or JSON". This is the only edit that changes a value's type. bigint, Date, RegExp, URL rows stay read-only.

**D4 Custom attributes.** `inspector-view.html` gives the Custom attributes property-list `editable.bind` from a view-model getter that is true unless the component is detached (as for Bindables). Writes use the attribute's `instanceId`, so nested path edits work unchanged.

## Copy

- Placeholder on a null/undefined row: `Number, true, false, null, text or JSON`
- Errors: `Couldn't set value: Enter a number`, `Couldn't set value: Enter true or false`
- No new menu item or button; attribute rows reuse "Click to edit" and More actions.

## Fixtures

- v2 `components/highlight.ts`: `colorChanged()` sets the host's `style.outlineColor` (needs the host element injected); `shadow-card` keeps using it.
- v2 and v1: one component already outside the docs screenshots gets `selectedUser = null` rendered as `${selectedUser.name}` guarded (`selected-user` text, empty when null). If a docs shot shows it, the shot is retaken in this item.

## Risks

- A null row set to JSON where the app expects a string: opt-in per edit, reversible by editing again; v2 bindable `set` coercers still run (observer path).
- Editing attribute bindables runs their `xChanged` handlers, as for element bindables today.
- D1 touches every hook call: only top-level numbers and bigints differ; the existing `evalHook` tests stay green unchanged.

## As built

- D4 uses `editable.bind="!readonly"` on the attribute property-list, the same binding as Bindables, instead of a new getter.
- The v2 `highlight` `colorChanged()` sets the host's whole `outline` (`2px solid <color>`) so the change is visible; it runs only on a change, so the initial page and the docs screenshots are unchanged.
- The null field is `selectedUser` on `toggled-panel` (v2 and v1), shown as `<span class="selected-user">`; no docs screenshot selects it.
- A rejected number or boolean keeps the editor open; Escape closes it and clears the message. A null or undefined row left empty (or set to its own type name) does not write.
- The hook rule is shared, so `null` and `undefined` top-level values in the Services tab's State are editable too, through the same set-value path.
- The unit test for the debug-values rule lives in `tests/hook-value-preview.spec.ts`. An extra e2e edits `counter.value` to `Infinity` on both fixtures.
