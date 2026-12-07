# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Unit (fakes shaped like aurelia-i18n 4.0.4, aurelia-dialog 2.0.0, aurelia-validation 2.0.0): the three `plugin-api` requirements; shape tests reject an object missing one member; `container.get` is never called (spy); v2 built-ins unchanged.
- [ ] 1.2 Implement D1-D4 (`v1.ts`, `install.ts` `builtIns`, `plugins/dialog.ts`).

## 2. Fixture

- [ ] 2.1 Install the D5 packages in `e2e/fixtures/aurelia1-app` from the public registry; `grep -c private-registry e2e/fixtures/aurelia1-app/bun.lock` is 0.
- [ ] 2.2 Fixture D5; rebuild the v1 fixture; without `?plugin` the default tree and the existing v1 e2e are unchanged. If a plugin does not configure, apply D6 and note it in the roadmap status.

## 3. E2E, docs, build

- [ ] 3.1 E2E (`aurelia1-devtools.spec.ts`): the "v1 fixture plugins" scenario; update the existing v1 Plugins test for the new link text.
- [ ] 3.2 Sync `openspec/specs/plugin-api`, `plugin-ui`; user guide "Plugins", "Aurelia 1 limitations"; Antora `plugins.adoc`, `aurelia-1.adoc`.
- [ ] 3.3 `bun run build`.
