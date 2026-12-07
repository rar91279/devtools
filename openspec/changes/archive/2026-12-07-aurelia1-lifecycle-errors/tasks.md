# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Unit (Aurelia 1 fakes): a throwing `attached` records one `lifecycle` entry with id and element name and rethrows the same object; a custom attribute's throw is not recorded; the wrap is installed once across tree changes; a non-throwing hook returns its result unchanged; a v2 entry still uses `definition.name`.
- [x] 1.2 Implement D1-D3.

## 2. E2E, docs, build

- [x] 2.1 Fixture D4; rebuild the v1 fixture; check the existing v1 e2e still pass (default tree unchanged).
- [x] 2.2 E2E (`aurelia1-devtools.spec.ts`): "Throw in attached" gives one Errors row naming `failing-panel`.
- [x] 2.3 Sync `openspec/specs/error-recording`; user guide "Errors", "Aurelia 1 limitations"; Antora `timeline.adoc`, `aurelia-1.adoc`.
- [x] 2.4 `bun run build`.
