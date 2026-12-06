# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Aurelia 1 hides what never works

- [x] 1.1 `components-tab` unit: no "Clear counts" on v1, shown on v2.
- [x] 1.2 `settings-page` unit: no "Track updates" row on v1; shell unit: Alt+U on v1 announces "Track updates needs Aurelia 2".

## 2. Source links and Services words

- [x] 2.1 `services-tab` unit: "Open in Sources" and "Open in editor" text buttons in the detail; option names, marker title, detail and announcement say "created" / "not created yet".
- [x] 2.2 `router-tab` unit: route detail and fallback row show the two text buttons in order.
- [x] 2.3 `profiler-tab`, `timeline-tab`, `inspector-view` units: same buttons, order and disabled titles.

## 3. Timeline, toolbars and icon words

- [x] 3.1 `timeline-tab` unit: Event section rows "Type" and "Subscribers"; no `layer` or `listeners` row; "Show 3 new".
- [x] 3.2 Units: the regex toggle reads "Regex" (Messaging, Services, Store); `refresh-button` reads "Refresh".
- [x] 3.3 `timeline-tab` and `profiler-tab` units plus CSS: words kept below 480 px (no `icon-only` class), toolbar wraps.
- [x] 3.4 `profiler-tab` unit: v1 notice copy and "Show in Timeline".

## 4. Row menu keyboard

- [x] 4.1 `property-list` unit: Enter, Space, ArrowDown on "More actions" and Shift+F10 / ContextMenu on the row open the menu with focus on the first item; Escape returns focus to the button.

## 5. E2E, docs, build

- [x] 5.1 E2E: v1 Components toolbar and Settings without the two controls; Services "AuthService, singleton, app, created" after Log in; Timeline at 400 px shows "Record" and "Clear"; row menu by keyboard in real DevTools.
- [x] 5.2 Sync `openspec/specs` (the seven capabilities), user guide (Components, Services, Timeline, Profiler, Settings), Antora pages and the screenshots of the touched tabs.
- [x] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
