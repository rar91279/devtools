# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 `updates` unit: ring of 20 per component while enabled, newest first, nothing while off, discarded by `drop`, `clear` and `disable`.
- [x] 1.2 Hook unit: `getRecentUpdates` describes text, element property, element attribute and child bindable targets; unparse failure gives `?`; 120-character cut; `gone` and `unsupported` errors.
- [x] 1.3 `updates` unit: `update-counts` carries `last` for the reported ids only.

## 2. Panel and inspector

- [x] 2.1 `components-tab` unit: `countBadge` title with and without `last`, singular "time".
- [x] 2.2 `inspector-view` + debug host unit: section collapsed by default, rows and time format, refresh on `update-counts` for the selected id (throttled), setting-off text and "Turn on", empty text, Aurelia 1 text and "Show in Timeline" on both surfaces.

## 3. E2E, docs, build

- [x] 3.1 E2E (`update-highlighting-devtools.spec.ts`): with the setting on, click + on Main Counter; the section lists "text ← value" and the badge title ends "Last: text ← value".
- [x] 3.2 Sync `openspec/specs` (`component-update-highlighting`, `component-inspector`, `component-tree-ui`); user guide Inspector and update highlighting; Antora `components.adoc`; refresh the touched screenshot.
- [x] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
