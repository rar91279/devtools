# Design

## Context

`previewValue` (`src/shared/value-preview.ts`) prints an object as its class name plus its own enumerable data keys, so a built-in with internal slots only prints `Date {}`. `setValueOnDebugInfo` (`src/hook/install.ts`) marks every object expandable; `expandDebugValue` then lists its own keys (none). `sanitizeForTransport` (stream payloads) and `toJson` (Copy, Store export) walk own keys too, so a RegExp or Error becomes `{}`. Contracts: architecture §4 `Property`; no `types.ts` change.

## Decisions

**D1 One text function.** `builtinText(value): string | null` in `value-preview.ts` returns the text for a `Date`, `RegExp`, `URL` or `Error` (checked with `instanceof` and, for values from another realm, `Object.prototype.toString`), else `null`:
- Date: `Date ` + `toISOString()`; an invalid date (`isNaN(getTime())`): `Invalid Date`.
- RegExp: `String(value)`, e.g. `/a+/g`.
- URL: `URL ` + `href`.
- Error: `name: message`, or `name` alone when the message is empty.

**D2 Previews.** `previewValue` returns `builtinText` first; inside an object preview (`nested`) the same text is used, so `{created: Date 2026-12-07T10:00:00.000Z}`, still cut at 80 characters.

**D3 Rows.** `setValueOnDebugInfo` sets `value` to the text; Date, RegExp and URL rows get `canExpand: false`, `canEdit: false`, type `object` (unchanged colour). An Error row keeps `canExpand: true` and `expandDebugValue` returns read-only rows `name`, `message`, `stack` and, when not undefined, `cause`.

**D4 Payloads and Copy.** `sanitizeForTransport`: Date → `toISOString()` (invalid: `"Invalid Date"`), RegExp → `String(value)`, URL → `href`; Error unchanged (already `{ message, stack, name }`). `toJson`: RegExp → `String(value)`, Error → `{ name, message }` (Date and URL already serialize through their `toJSON`).

**D5 Scope.** Temporal, typed arrays, WeakMap/WeakSet and Promise are not covered (backlog round-18 candidate 7).

## Copy

- `Date 2026-12-07T10:00:00.000Z`, `Invalid Date`, `/a+/g`, `URL https://example.com/a?b=1`, `TypeError: boom`

## Risks

A subclass of Error with extra own fields loses them in the row text; they stay visible when the row is expanded only for `name`, `message`, `stack`, `cause`. Accepted: rare in view-models.
