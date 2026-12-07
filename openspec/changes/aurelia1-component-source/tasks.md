# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Unit: `v1ComponentType` for `behavior.target`, the `viewModel.constructor` fallback and a plain object; `getComponentType` of a v1 controller; `definitionInfo` of a v1 controller has `hasType: true`.
- [ ] 1.2 Implement D1, D2.

## 2. Inspector

- [ ] 2.1 Unit: a v1 component with `hasType: true` shows "Sources" and "Editor" in the header and both menu items; Alt+O calls `openInSources`.
- [ ] 2.2 Implement D3.

## 3. E2E, docs, build

- [ ] 3.1 E2E (`aurelia1-devtools.spec.ts`, real DevTools): Sources on `counter` opens `counter.js`.
- [ ] 3.2 Sync `openspec/specs/component-source-navigation`; user guide "Aurelia 1 limitations"; Antora `components.adoc`, `aurelia-1.adoc`.
- [ ] 3.3 `bun run build`.
