# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook groups

- [x] 1.1 Hook unit: 250, 100, 25 000 items; a 150-entry Map and Set; expanding a group returns only its range.
- [x] 1.2 Implement D1, D2; add `Property.groupOf` to `src/shared/types.ts`.

## 2. Panel

- [x] 2.1 Unit (`flattenProperties`, `property-list`): the path through a group; a group row has no value, edit control, menu, copy or log; its title.
- [x] 2.2 Implement D3, D4.

## 3. Store

- [x] 3.1 Unit (`store-format`): 250 items give three groups, item 249 reachable, no "more" row; group expansion kept across rows.
- [x] 3.2 Implement D5.

## 4. E2E, docs, build

- [x] 4.1 Add a 250-item `bigList` of numbers to `plain-note` in the v2 and v1 fixtures; rebuild both.
- [x] 4.2 E2E (inspector spec, Aurelia 1 and 2): expand `bigList` and `[200 … 249]`, see `249`; edit item `150` to 7 and see 7 after the component is selected again.
- [x] 4.3 Sync `openspec/specs/component-inspector`, `store-tab`; user guide "Live values and editing", "Store tab"; Antora `components.adoc`, `store.adoc`.
- [x] 4.4 `bun run build`.
