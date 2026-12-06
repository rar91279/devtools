# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 `tests/property-path.spec.ts`: the four unit scenarios of "Nested values are edited by path"; add item, add property (new, existing), delete item and key; v1 double.
- [x] 1.2 Implement D1 in `src/hook/property-path.ts`; expose on the hook and the debug host; types.

## 2. Property list

- [x] 2.1 Unit (both surfaces' shared component): nested commit calls `setPropertyPath` with the row path; menu items per row kind; Add item and Add property fields, Enter, Escape and focus; error on the parent row (compare texts, ids and attributes, never DOM elements with `toBe`).
- [x] 2.2 Implement D2-D4; remove `updateValues` (hook and host) and its tests.

## 3. E2E, docs, build

- [x] 3.1 `inspector-devtools.spec.ts`: edit `users[0].name`, delete `users[1]`, on the Aurelia 2 and Aurelia 1 fixtures (no fixture change needed).
- [x] 3.2 Sync `openspec/specs/component-live-state`; user guide "Live values and editing" (nested edit, Add item, Add property, Delete, what stays read-only); Antora `components.adoc`, `elements-pane.adoc`.
- [x] 3.3 `bun run build`.
