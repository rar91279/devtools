# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Stack parsing

- [x] 1.1 `tests/stack.spec.ts`: named, anonymous, `async`, `new`, eval-ish and URL-less frames; line and column. Implement `src/shared/stack.ts`; switch the hook's `siteFromStack` to it (existing message-log and errors tests stay green).

## 2. Stack trace component and Timeline

- [x] 2.1 `tests/stack-trace.spec.ts`: list label, frame text, button label and title, extension frames omitted, 50-frame cap, click vs Shift+click vs Shift+Enter. Implement `stack-trace.ts|html`, register in `src/panel/main.ts`.
- [x] 2.2 Timeline detail uses `<stack-trace>` and announces results (unit). Implement.

## 3. Services link

- [x] 3.1 Inspector unit: "Show in Services" per Injected row in the panel only. Services unit: `showRegistration` selects the row, an ancestor, or announces the miss. Implement in `inspector-view`, `panel-app`, `services-tab`.

## 4. Profiler and pane

- [x] 4.1 Profiler unit: detail buttons, gone state, editor reason. Implement.
- [x] 4.2 Pane unit: "Show in Timeline" sends `tab: 'timeline'`; `devtools.ts` forwards it; `panel-app` switches tab. Implement (`OpenPanelMessage.tab`).

## 5. E2E, docs, build

- [x] 5.1 E2E: Timeline frame link opens `broken-widget.ts` (real DevTools); Show in Services selects the injected registration; Profiler Open in Sources shows `counter.ts`; pane "Show in Timeline" shows the panel's Timeline tab.
- [x] 5.2 Sync `openspec/specs` (`timeline-tab-ui`, `component-inspector`, `profiler-tab-ui`, `elements-sidebar`); user guide Timeline, Inspector, Profiler, Elements pane; Antora `timeline.adoc`, `components.adoc`, `profiler.adoc`, `elements-pane.adoc`, `services.adoc`.
- [x] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.

## Notes from the build

- There was no copy-to-clipboard button for the stack to keep (design D2); the stack is only the frame list.
- `devtools.ts` needed no change: the panel receives `au-devtools:open-panel` itself. The pane also saves `timeline` as the panel's stored tab before sending, so a panel that has not loaded yet starts on the Timeline.
- Headless DevTools answers `panel.show()` with `shown: true` but keeps Elements selected, so `early-events-devtools.spec.ts` shows the panel itself and checks the Timeline tab.
- The v2 fixture's `service-scope` now uses constructor injection (`static inject = [ScopedCounter]`) so the inspector has an Injected row to link; no fixture uses `inject` otherwise.
- Shift+Enter on a frame is in `src/shared/shortcuts.ts` and `shortcuts.adoc`.
