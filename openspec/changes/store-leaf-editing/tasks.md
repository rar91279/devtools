# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Store hook unit: `storeEditState('default', ['user', 'name'], 'Ann')` sends `JUMP_TO_STATE` once with the edited JSON, adds one `@edit user.name` record with 1 change and makes it current; while paused it still adds the record.
- [x] 1.2 Unit: missing path, object target and no time travel give the exact errors and change nothing; it never throws.
- [x] 1.3 Implement D1; types; eval API in `install.ts`; debug host method.

## 2. Store tab

- [x] 2.1 Store tab unit: current row of a time-travel store: string, number, boolean and null values are editable, objects are not; non-current row: no edit control and the exact title; no Add or Delete in More actions (compare attributes and text, never DOM elements with `toBe`).
- [x] 2.2 Unit: commit calls `storeEditState` with the path and parsed value, the new row is selected, "Page state changed: count" is announced; an error shows "Couldn't set value: …".
- [x] 2.3 Implement D2, D3.

## 3. E2E

- [x] 3.1 `store-devtools.spec.ts` (v2): edit `count` to 5: the page shows 5; Jump to the previous row: the page shows the old count.
- [x] 3.2 `aurelia1-devtools.spec.ts`: edit `filter` to `"open"`: the page shows "filter open".

## 4. Docs, build

- [x] 4.1 Sync `openspec/specs/store-tab`, `state-store-inspection`; user guide "Store" (editing a value, `@edit` rows, undo by Jump); Antora `store.adoc`; regenerate `store.png`.
- [x] 4.2 `bun run build`.
