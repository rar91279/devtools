# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Notice button

- [ ] 1.1 Unit (`state-notice`, panel): the button only in the panel and only on `not-found` and `not-found-reload`; an invalid file shows Load's error.
- [ ] 1.2 Implement D1, D2 (reuse the Profiler's file checks; no second parser).

## 2. File-only Profiler

- [ ] 2.1 Panel and Profiler unit: only the Profiler tab, the loaded line, toolbar Load, Compare…, Close profile; no Record, Reload and profile, Save, Clear; Close returns to the notice; detection while open adds the tabs and keeps the file.
- [ ] 2.2 Implement D3, D4.

## 3. E2E, docs, build

- [ ] 3.1 Add a small saved profile file under `e2e/fixtures/` (saved from the v2 fixture with the current format).
- [ ] 3.2 E2E: open the panel on a page without Aurelia (a test route serving plain HTML), Open a saved profile, the activities are listed; Close profile shows the notice.
- [ ] 3.3 Sync `openspec/specs/devtools-panel`; user guide "Profiler tab" (open a profile without an app) and "Troubleshooting"; Antora `profiler.adoc`.
- [ ] 3.4 `bun run build`.
