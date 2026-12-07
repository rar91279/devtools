# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Helpers

- [x] 1.1 Unit (`store-format`): `findInState` key and value matches, null and numbers, cap at 200, paths through groups; `stateSizes` and the unit formatting (B, KB, MB), object and array states.
- [x] 1.2 Implement D2 and the size part of D4.

## 2. Store tab

- [x] 2.1 Store tab unit: the field, filtered tree with ancestors expanded and marks, the result lines, Escape restores, the size line follows the row and hides when the state is not kept.
- [x] 2.2 Implement D1, D3, D4.

## 3. E2E, docs, build

- [x] 3.1 E2E (`store-devtools.spec.ts`, v2 `count` and v1 `filter`): type the key in Find in state, the `count` row is shown; the size line starts with "State size:".
- [x] 3.2 Sync `openspec/specs/store-tab`; user guide "Store tab"; Antora `store.adoc`.
- [x] 3.3 `bun run build`.
