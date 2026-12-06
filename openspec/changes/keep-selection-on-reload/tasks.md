# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Path helper

- [x] 1.1 `tests/selection-path.spec.ts`: path of the second `user-card`; `matchPath` returns the exact id, or the deepest ancestor with its depth; several apps; no match.
- [x] 1.2 Implement `src/panel/tabs/selection-path.ts` (D1).

## 2. Components tab

- [x] 2.1 Unit (fake debug host, fake timers): the three unit scenarios of the delta spec; compare row ids and texts, never DOM elements with `toBe`.
- [x] 2.2 Implement D2, D3.

## 3. E2E, docs, build

- [x] 3.1 `panel-components.spec.ts` (or a `-devtools` spec if reload needs real DevTools): reload keeps the second `user-card`.
- [x] 3.2 Sync `openspec/specs/component-tree-ui`; user guide "Component tree" (one paragraph, the three texts); Antora `components.adoc`.
- [x] 3.3 `bun run build`.
