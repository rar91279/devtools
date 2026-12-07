# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Unit (Aurelia 1 router fakes): pipeline steps per slot in order with class and instance owners; active route lists only implemented hooks; inactive routes `hooks: null`; no module is loaded.
- [x] 1.2 Implement D1-D3 (`types.ts`, `router-v1.ts`).
- [x] 1.3 Unit: `getRouteSource` for the class, a hook, a step's `run`, an inactive route and a redirect.
- [x] 1.4 Implement D4.

## 2. Panel

- [x] 2.1 Unit: Hooks section on v1; "<owner> (pipeline)"; the inactive texts; no "Not supported in Aurelia 1".
- [x] 2.2 Implement D5.

## 3. E2E, docs, build

- [x] 3.1 Fixture D6 (`AuthorizeStep`); rebuild the v1 fixture.
- [x] 3.2 E2E (`aurelia1-devtools.spec.ts`): `/users/1` hooks and Open in Sources on `users/:id`; `/` lists `authorize`; `reports` inactive text.
- [x] 3.3 Sync `openspec/specs/router-inspection`, `panel-router-tab`; user guide "Router", "Aurelia 1 limitations"; Antora `router.adoc`, `aurelia-1.adoc`.
- [x] 3.4 `bun run build`.
