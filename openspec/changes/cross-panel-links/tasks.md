# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Stack parsing

- [ ] 1.1 `tests/stack.spec.ts`: named, anonymous, `async`, `new`, eval-ish and URL-less frames; line and column. Implement `src/shared/stack.ts`; switch the hook's `siteFromStack` to it (existing message-log and errors tests stay green).

## 2. Stack trace component and Timeline

- [ ] 2.1 `tests/stack-trace.spec.ts`: list label, frame text, button label and title, extension frames omitted, 50-frame cap, click vs Shift+click vs Shift+Enter. Implement `stack-trace.ts|html`, register in `src/panel/main.ts`.
- [ ] 2.2 Timeline detail uses `<stack-trace>` and announces results (unit). Implement.

## 3. Services link

- [ ] 3.1 Inspector unit: "Show in Services" per Injected row in the panel only. Services unit: `showRegistration` selects the row, an ancestor, or announces the miss. Implement in `inspector-view`, `panel-app`, `services-tab`.

## 4. Profiler and pane

- [ ] 4.1 Profiler unit: detail buttons, gone state, editor reason. Implement.
- [ ] 4.2 Pane unit: "Show in Timeline" sends `tab: 'timeline'`; `devtools.ts` forwards it; `panel-app` switches tab. Implement (`OpenPanelMessage.tab`).

## 5. E2E, docs, build

- [ ] 5.1 E2E: Timeline frame link opens `broken-widget.ts` (real DevTools); Show in Services selects the injected registration; Profiler Open in Sources shows `counter.ts`; pane "Show in Timeline" shows the panel's Timeline tab.
- [ ] 5.2 Sync `openspec/specs` (`timeline-tab-ui`, `component-inspector`, `profiler-tab-ui`, `elements-sidebar`); user guide Timeline, Inspector, Profiler, Elements pane; Antora `timeline.adoc`, `components.adoc`, `profiler.adoc`, `elements-pane.adoc`, `services.adoc`.
- [ ] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
