# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4180, 4181, 4190, 4191. No dependency, permission, manifest or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Build after `two-app-fixture`. Commit each finished task.

## 1. Verify and measure first

- [ ] 1.1 Design D1: `getApps()` and `getComponentTreeV2().apps` order and count on `?twoApps` (and v1); record in Results.
- [ ] 1.2 Record `build/hook.js` bytes on HEAD.

## 2. Hook

- [ ] 2.1 Design D2: failing unit test for the per-app fields (router, stores, plugins); split `appStores` out of `discover()`; extend `getApps` and `AppSummary`; store and apps tests green; bytes after in Results (budget 350).

## 3. Panel

- [ ] 3.1 Design D3-D5: `getApps` on the debug host; `OverviewTab` with unit tests (cards, counts, "No router"/"No store"/"None", Show root, router and store links, empty state); first in `PANEL_TABS`; update the tab-list unit tests and every e2e that asserts the full tab list.
- [ ] 3.2 `e2e/tests/overview-devtools.spec.ts`: "Overview" scenarios on `?twoApps` and the v1 fixture; the "Default width" tab bar e2e still green.

## 4. Docs

- [ ] 4.1 Design D6: guide section, Antora `overview.adoc` and nav, screenshot from `e2e/docs/screenshots.spec.ts`; sync `openspec/specs/devtools-panel/spec.md` and add `openspec/specs/overview-tab/spec.md`.

## 5. Check

- [ ] 5.1 `bun run lint`, `bun x openspec validate overview-tab --strict`, `bun x playwright test --config=e2e/playwright.config.ts "Overview"`, `bun test tests/spacing.spec.ts`, `bun run build`.
