# Tasks

Fixture and e2e work; product code only if the check finds a defect (then TDD). Every group ends with `bun test` and `bun run lint` green. E2E needs `bun run build`, the fixture rebuilt (`dist` and `dist-prod` for v2, `build` for v1) and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Fixtures

- [x] 1.1 v2: Plugins card (off/on copy exactly as design), query kept, "Forms" nav link while on. The router rewrites `?plugins` to `?plugins=` on start; both forms count as on.
- [x] 1.2 v1: Plugins card and `?plugin` registering "V1 Cart"; `aurelia1-devtools.spec.ts` uses the parameter instead of its inline registration.
- [x] 1.3 Rebuild both fixtures; check `bun.lock` files have no `private-registry.example`.

## 2. Real-DevTools check

- [x] 2.1 E2E `plugins-devtools.spec.ts`: from `/` follow the link; Plugins tab lists Cart, Dialogs, i18n with content; Change locale to `de` updates "Current locale"; Add item raises Items; opening the fixture dialog lists it under Open dialogs; `/forms` inspector Validation section; Turn off plugins hides the tab.
- [x] 2.2 Fix small copy/data defects found (TDD) or add them to `backlog.md` round-13 candidate 6. Found and fixed two: Dialogs was missing until a component first resolved `IDialogService` (now listed with "No open dialogs", without creating the service), and the Plugins tab stayed after a reload to a page without plugins (detection stays "detected" across a reload; the panel now reads the plugin list again on the first detection check of a new document). Both got MODIFIED deltas (`plugin-api`, `plugin-ui`). Nothing went to the backlog.

## 3. Docs, build

- [x] 3.1 User guide "Plugins": how to try the tab on the fixtures; Antora `plugins.adoc`; sync `openspec/specs/plugin-ui`.
- [x] 3.2 `bun run build`.
