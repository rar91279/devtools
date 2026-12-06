# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Property rows

- [ ] 1.1 `property-list` unit: click on an editable value opens the editor; click on key, gap or object value does not; title "Click to edit".
- [ ] 1.2 Unit: rows render only Copy and "More actions"; menu items per row kind; "Log changes to console" and "Pause when it changes" call the same paths as the old toggles; badges and `aria-describedby` text; W/B unchanged.
- [ ] 1.3 CSS: buttons visible on hover and on the focused row; badge style; 200 px pane without horizontal scroll.

## 2. Stack frames and Router

- [ ] 2.1 `stack-trace` unit: "Editor" button calls the editor opener with `{ kind: 'site', site }`; link title "Open in Sources".
- [ ] 2.2 `router-tab` unit: "Use in Navigate" fills and focuses the field; Shift+Enter in the tree does nothing.

## 3. E2E, docs, build

- [ ] 3.1 E2E: single click edits Main Counter's `label`; menu "Log changes to console" logs on `+`; Timeline error frame "Editor" (stubbed editor URL) and link to Sources; Router "Use in Navigate".
- [ ] 3.2 Sync `openspec/specs` (`property-watch-and-break` "Row keyboard shortcuts" text, `component-live-state`, `timeline-tab-ui`, `store-tab` "Dispatched from", `messaging-tab` "Published from", `panel-router-tab`); user guide Inspector and Router; Antora pages.
- [ ] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
