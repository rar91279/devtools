# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Hook unit tests: own instance function, prototype method, inherited base method, not implemented, unknown name, component missing, v1 controller shape. Implement `getLifecycleHookSource`. (The pure lookup lives in `src/hook/lifecycle.ts`, tested in `tests/hook-lifecycle.spec.ts`, with the hook name lists moved there from `install.ts`.)

## 2. Debug host

- [x] 2.1 `tests/sidebar-debug-host.spec.ts`: `openLifecycleHook` eval string contains `getLifecycleHookSource("aui-4","binding")` and `inspect(`; the `lifecycle` editor target uses the hook text and no name fallback. Implement.

## 3. Inspector

- [x] 3.1 `tests/inspector-view.spec.ts`: hook row buttons only for implemented hooks, labels and titles, editor unavailable state, the alert on failure. Implement in `inspector-view.ts|html` and `sidebar-app.css` (icon buttons reuse the header's `.icon-btn` style). Changed from the design: an unset editor does not mark the hook button `aria-disabled`; like every Open in editor, the title gives the reason and a click opens Settings at the missing field.
- [x] 3.2 Header editor icon, `⋯` menu shortcut labels, Alt+Shift+O on both surfaces, not in text fields (compare ids and attributes, never DOM elements). Implement.

## 4. E2E, docs, build

- [x] 4.1 `e2e/tests/inspector-devtools.spec.ts`: Open in Sources on `broken-widget`'s `binding` row shows `broken-widget.ts`. `e2e/tests/open-in-editor-devtools.spec.ts`: Alt+Shift+O on `user-card` requests the class URL; v1 `message-log` `attached` row requests `src/components/message-log.js` with the hook's line.
- [x] 4.2 Sync `openspec/specs` (`component-source-navigation`, `component-inspector`); user guide Inspector and Keyboard shortcuts; Antora `components.adoc`, `shortcuts.adoc`; backlog round-7 #1 marked done.
- [x] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
