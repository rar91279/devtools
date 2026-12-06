# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Detection after navigation

- [x] 1.1 `detection-status` unit (fake timers): detected -> checking shows "Looking for Aurelia…" at 300 ms, not at 299 ms; a second and third navigation do the same.
- [x] 1.2 `devtools` unit: `onNavigated` waits for `complete` + 1 s, runs the detection eval and writes `not-found`; a newer navigation cancels the older check; at most 10 s of polling.
- [x] 1.3 Shells: Pick renders only while detected; Alt+P does nothing while not detected.

## 2. Elements pane selection

- [x] 2.1 `sidebar-app` unit: element without component clears the inspector and shows the `<body>` notice; element inside a component shows the "Showing … the component that contains …" line; host element shows no line.
- [x] 2.2 Remove the early events note, its link and its announcement; delete their tests.

## 3. E2E, docs, build

- [x] 3.1 E2E (real DevTools): navigate the v2 fixture tab to a static page (fixture `public/` HTML without Aurelia) and back; panel and pane show the notices, then the app again. Select `<body>` in Elements; the pane shows the notice.
- [x] 3.2 Sync `openspec/specs` (`detection-status-ui`, `elements-sidebar`, `devtools-panel`, and `ui-states` "Plain early events note" if it describes the pane); user guide (Elements pane, Troubleshooting); Antora `elements-pane.adoc` or equivalent.
- [x] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
