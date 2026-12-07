## Why

Users of NgRx, Zustand and Angular DevTools complain that values which are not plain JSON show as empty (ngrx-toolkit #104, zustand #2561, angular #63874) and write mappers to work around it. We do the same for built-ins with no own keys: a `Date`, `RegExp`, `URL` or `Error` previews as `Date {}`, expands to nothing, and becomes `{}` in stream payloads and Copy. That reads as a bug in the user's app. Critique complaint 2, proposal P2 of `docs/team/tool-critique-round-17.md`.

Roadmap feature id: `readable-values` (roadmap "Next: round 17", item 1; architecture §23 R17-1).
Dependencies: none.

## What Changes

- One text per built-in: `Date 2026-12-07T10:00:00.000Z` (an invalid date: `Invalid Date`), `/a+/g`, `URL https://example.com/a?b=1`, `TypeError: boom` (only the name when the message is empty).
- The same text in one-line previews, inspector rows, Store and Messaging payloads (`sanitizeForTransport`) and Copy (`toJson`).
- Date, RegExp and URL rows do not expand and are not editable; an Error row expands to read-only `name`, `message`, `stack` and `cause` (when set).

Aurelia 1: works the same (shared code).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Built-in values are readable", "Built-in value rows".

## Impact

`src/shared/value-preview.ts` (`builtinText`, `previewValue`, `toJson`), `src/hook/install.ts` (`setValueOnDebugInfo`, `expandDebugValue`), `src/hook/sanitize.ts` (`sanitizeForTransport`, moved out of `install.ts` so it can be unit tested), unit tests `tests/value-preview.spec.ts` and the hook expansion tests, v2 fixture (`createdAt` on one component), one e2e in the inspector spec. User guide "Live values and editing"; Antora `components.adoc`.
