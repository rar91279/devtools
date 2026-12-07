# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Unit (Aurelia 1 fakes): `repeat` row of kind `template-controller` with `user-card` under it; `if` with `toggled-panel`; `else` and `with` named after their attribute; `inShadowRoot` from the container element's root node; the outline of a `repeat` spans its views, an `if` without a view has none.
- [x] 1.2 Implement D1-D3 (`tree.ts`, `overlay.ts`).

## 2. E2E, docs, build

- [x] 2.1 Fixture D5; rebuild the v1 fixture.
- [x] 2.2 Update the assertions that say v1 has no template-controller or shadow rows (`aurelia1-devtools.spec.ts:79`, `aurelia1-hook.spec.ts:53`); run every `aurelia1-*` e2e spec and fix any count that read the old tree shape.
- [x] 2.3 E2E (`aurelia1-devtools.spec.ts`): the two `component-tree-ui` scenarios and the `component-tree` fixture scenario.
- [x] 2.4 Sync `openspec/specs/component-tree`, `component-overlay`, `component-tree-ui`; user guide "Components", "Aurelia 1 limitations"; Antora `components.adoc`, `aurelia-1.adoc`.
- [x] 2.5 `bun run build`.
