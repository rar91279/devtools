# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. Start after round 20 (`src/hook/debug-values.ts` exists). E2E headless, never `HEADED`, never ports 4180/4181; rebuild a fixture after changing it. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Argument encoding

- [x] 1.1 Unit (`tests/sidebar-debug-host.spec.ts`): `Infinity`, `-Infinity`, `NaN`, `-0`, `10n` encoded as source; an object argument unchanged; the existing `evalHook` tests unchanged.
- [x] 1.2 Implement D1.

## 2. Typed input and messages

- [x] 2.1 Unit (`tests/property-list.spec.ts`): `NaN` and `Infinity` accepted; `abc` keeps edit with "Couldn't set value: Enter a number" in `role="alert"`; boolean `yes` gives "Couldn't set value: Enter true or false".
- [x] 2.2 Implement D2.

## 3. Null and undefined

- [x] 3.1 Unit (debug-values spec): `null` and `undefined` rows `canEdit: true`; bigint, Date, RegExp, URL stay false.
- [x] 3.2 Unit (property-list): null row edited to JSON object, number, text; empty keeps null; the placeholder text.
- [x] 3.3 Implement D3.

## 4. Custom attributes

- [x] 4.1 Unit (`tests/inspector-view.spec.ts`): the attribute list editable when attached, read-only when detached.
- [x] 4.2 Implement D4 (a getter in `inspector-view.ts`).

## 5. Fixtures, e2e, docs

- [x] 5.1 v2 `highlight` `colorChanged` sets the host outline colour; a v2 and a v1 component with `selectedUser = null` shown as text; rebuild both fixtures.
- [x] 5.2 E2E v2: edit `highlight.color` to `red`, the host outline is red; edit `selectedUser` to `{"name":"Ann"}`, Ann shows within 500 ms.
- [x] 5.3 E2E v1: the same null-field edit.
- [x] 5.4 User guide: editing paragraph names null fields, typed input and attribute editing.

## 6. Check

- [x] 6.1 Sync main specs; `openspec validate editing-gaps --strict`.
- [x] 6.2 `bun test`, `bun run lint`, `bun run build`; pre-hook byte-identical.
- [x] 6.3 Full Playwright suite once, Aurelia 1 specs three times, docs screenshots unchanged beyond noise (or the retaken shot named in the commit).
- [x] 6.4 Senior Engineer review (reviewed and approved in the round 21 workflow, 2026-12-07).
