# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 `console-refs` unit: `inspectAurelia` defined non-enumerable, kept when the page owns the name, resolves element / view-model / controller, return strings, one direct batch per success, nothing on errors.
- [ ] 1.2 Hook unit: `logExpression` logs with the label and returns `{ ok: true }`; an error returns `{ error }` and logs nothing.

## 2. Devtools page and panel

- [ ] 2.1 Devtools page unit: `inspect-request` from the inspected tab calls `panel.show()` and sends `OpenPanelMessage` with `componentId` and `frameUrl`; other tabs and other event kinds ignored; request kept until the first `onShown`.
- [ ] 2.2 `panel-app` unit: `onOpenPanel` switches the frame when `frameUrl` differs, selects the component, announces the not-inspectable frame text.

## 3. Evaluate

- [ ] 3.1 `inspector-view` + debug host unit: "Log result to console" button state, `logExpression` eval, announcement, error display, both hint texts.

## 4. E2E, docs, build

- [ ] 4.1 E2E (`console-references-devtools.spec.ts`): run `inspectAurelia(document.querySelector('user-card'))` through CDP `Runtime.evaluate` with `includeCommandLineAPI` in the page target; the Aurelia panel shows with `user-card` selected; "Log result to console" for `this.value` reaches a page console listener.
- [ ] 4.2 Sync `openspec/specs` (`console-references`, `devtools-panel`, `component-inspector`); user guide Console references and Evaluate; Antora `console.adoc` (or the page that documents `$auN`) and `shortcuts.adoc` if touched.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
