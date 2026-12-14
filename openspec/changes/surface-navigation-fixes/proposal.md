## Why

The user tested `dist/` by hand in branded Chrome after round 43 (2026-12-14) and reported five navigation bugs on the three surfaces that the automated suite passed:

- Bug 1: "Open in Aurelia panel doesnt work at all" (the Elements pane link). Headless Chrome ignores `panel.show()` but the devtools page still answers `shown: true`, so the fallback never shows and the round 28 tab switch was never checked by a person (backlog row "round 28 QA").
- Bug 2: "Open template in Sources opens compiled file": Sources shows the Vite-compiled module of `user-card.html` (`export const template = "…"`, `CustomElement.define`), which "helps nobody"; Open in editor works.
- Bug 3: "Show in Elements Button does not make sense in the Elements tab (in Components it does)".
- Bug 4: "Show in Sources Button in the Sources Aurelia Pane makes also no sense, i'm already here".
- Bug 5: "Bindables in Sources is broken": the Sources pane shows the Bindables header with count 3 and a magenta outline, but no usable rows.

Roadmap feature id: `surface-navigation-fixes` (roadmap "Next: round 44", item 2). Dependencies: none; it touches the inspector header that `action-button-consistency` restyles, so it lands first.

## What Changes

- Open in Aurelia panel reports the panel as shown only when the panel's `onShown` really fires; otherwise it selects the component in the panel and shows a visible note telling the user to click the Aurelia tab. The panel selects the component whether it was loaded before or not.
- Open template in Sources opens the original HTML when DevTools has it; when Sources could only show the compiled module, the entry and the Template row's Sources button are not offered (Open template in editor stays).
- The Elements pane's inspector header has no Reveal in Elements (nor its More menu entry and Alt+E); the Sources pane's header has no Open in Sources (nor its More menu entry and Alt+O). The panel keeps both.
- The Sources pane's Bindables section shows its rows, readable, at a pause; the cause is found by reproduction first.
- Every fix starts with a test that fails today for the user's reason.

Not built (user): any backlog row, Copy as Markdown, auto-open DevTools, the npm helper, the host-permission prompt. No new permission, no `chrome.debugger`, no new dependency.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `elements-sidebar`: Open in Aurelia panel tells the truth about the tab switch; no Reveal in Elements in the pane.
- `sources-sidebar`: no Open in Sources in the pane's header; Bindables rows render at a pause.
- `component-source-navigation`: Reveal in Elements only where it navigates away; the template opens as original HTML or not in Sources at all.

## Impact

- `src/devtools/devtools.ts` (`showPanel`, the `au-devtools:open-panel` listener), `src/sidebar/sidebar-app.ts|html` (fallback note), `src/panel/panel-app.ts` (`onOpenPanel`).
- `src/sidebar/source-locator.ts` (`templateFor`), `src/sidebar/sidebar-debug-host.ts` (`findTemplate`, `openTemplateInSources`), `src/sidebar/components/inspector-view.ts|html` (header actions per surface, template entries).
- `src/sources/sources-app.html|ts`, `src/sidebar/styles/*.css` if the Bindables cause is layout.
- Tests: `tests/sidebar-app.spec.ts`, `tests/devtools*.spec.ts`, `tests/source-locator*.spec.ts`, `tests/inspector-view*.spec.ts`, `tests/sources-app*.spec.ts`; e2e `open-in-aurelia-panel-devtools`, `sources-pane-devtools`, the template e2e in `member-sources-devtools` or `open-in-editor-devtools`.
- Docs: `docs/user-guide.md`, Antora Elements pane, Sources pane and Open in Sources pages; screenshots where the header changes.
