# Tasks

Start only after round 7 `plain-words` is merged. TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Shared Refresh

- [x] 1.1 `tests/refresh-button.spec.ts`: label, title, click, disabled. Implement `src/sidebar/components/refresh-button.ts|html`; register in `src/panel/main.ts`.

## 2. Toolbar order

- [x] 2.1 Unit, per tab, DOM order as design D1 (Components, Services, Messaging both views, Timeline, Store, Router, Profiler, Plugins). Reorder templates, add `.toolbar-spacer`, use `<refresh-button>`.
- [x] 2.2 Merge the Services and Store rows (D2); container query below 480px.
- [x] 2.3 Router and Store Refresh with announcements (D4).

## 3. Services sections

- [x] 3.1 `services-tab` unit: toggle headers, default expanded, kept across selection, Enter. Implement with `expandedSections`.

## 4. E2E, screenshots, docs, build

- [x] 4.1 Update e2e selectors that use old labels (`grep -rn "Refresh" e2e/tests`); add the "every reloading tab" check (`panel.spec.ts`), narrow Store (`store-devtools.spec.ts`) and Aurelia 1 Store Refresh (`aurelia1-devtools.spec.ts`).
- [x] 4.2 Screenshot pass: `bun x playwright test --config=e2e/docs/playwright.config.ts`; review every image in light and dark; fix regressions.
- [x] 4.3 Sync `openspec/specs` (`ui-states`, `services-tab`, `panel-router-tab`, `store-tab`); user guide toolbar descriptions; Antora pages of every tab that describe toolbar order or Refresh.
- [x] 4.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.

Notes: the e2e checks for every reloading tab and the narrow Store live in `e2e/tests/toolbar-consistency-devtools.spec.ts` (real DevTools) instead of `panel.spec.ts` and `store-devtools.spec.ts`, because `panel.html` alone has no page data for Services, Router, Store and Plugins. The narrow check sets the Store tab panel to 360px. The plugin-ui and messaging-tab deltas cover the new Plugins Refresh title and the Messages toolbar order. The screenshot pass regenerated every image; only `components-dark.png` has a dark variant.
