# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Header

- [ ] 1.1 `inspector-view` unit: three text buttons in panel and pane; below 260 px they are the first `⋯` items; menu items and order; no Log or Services icon; shortcuts unchanged.
- [ ] 1.2 Unit: Aurelia 1 renders no Sources and no Editor; stale component keeps them `aria-disabled`.

## 2. Sections

- [ ] 2.1 Unit: order; Errors first only with errors; "Internals" collapsed by default, subtitle, remembered; Evaluate last.
- [ ] 2.2 Unit: Lifecycle hooks only implemented, count, empty sentence.
- [ ] 2.3 Unit: DI title on v1; no Available services, no footer button.
- [ ] 2.4 Unit: "Updates" title, hidden while the setting is off and on v1.
- [ ] 2.5 Unit: no polling notice.

## 3. Console line and Evaluate

- [ ] 3.1 Unit: header "In the Console: $au0" with title; tree hint "$au0".
- [ ] 3.2 Unit: Evaluate one button; "Log to console" only after a result; no hint.

## 4. E2E, docs, build

- [ ] 4.1 E2E: pane header shows "Elements", "Sources", "Editor" at default width; Internals collapsed, then open and remembered after reselect; v1 header; e2e helpers open Internals where a spec needs a section inside.
- [ ] 4.2 Sync `openspec/specs` (`component-inspector`, `component-source-navigation`, `ui-states`, `console-references`, `services-tab`, `component-live-state` polling notice mention); user guide Inspector; Antora components page and screenshots.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
