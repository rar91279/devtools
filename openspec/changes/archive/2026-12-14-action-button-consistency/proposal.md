## Why

User bug 9 after round 43 (2026-12-14, branded Chrome): "inconsistent buttons". Messaging's detail shows bordered text buttons "Open in Sources" / "Open in editor" (`text-btn`); the Components inspector header shows borderless icon + short label buttons "Elements", "Sources", "Editor" (`icon-btn labelled`). The user: "use this consistently, check others too", the Components style everywhere.

Today the three actions are written out by hand in about 30 places across 11 templates, with three looks (`text-btn`, `icon-btn labelled`, icon-only `icon-btn`), copied SVGs and varying titles.

Roadmap feature id: `action-button-consistency` (roadmap "Next: round 44", item 3). Dependencies: after `surface-navigation-fixes`, which decides which header actions each surface shows.

## What Changes

- One shared custom element, `nav-action`, renders Reveal in Elements, Open in Sources and Open in editor in the Components inspector style: borderless ghost button, the header's `<>` / `{}` / pencil icon, the short label "Elements" / "Sources" / "Editor", one size, the tooltip and aria-label pattern of the header, `aria-disabled` (focusable) when unavailable.
- Every place that offers these actions uses it: the inspector (header, error entries, hooks, hook classes, computed, watch callbacks, template row, template bindings, slot content), Messaging, Timeline, Store (through `stack-trace`), Router, Services, Resources, Profiler, Leak check, the Elements pane and the Sources pane. Member rows in the inspector's dense lists use its icon-only form, the same icon and tooltip, as they do today.
- The button styles of `.header-actions .icon-btn.labelled` move to one shared rule; the copied SVGs and per-tab rules for these buttons go.
- A static unit test fails when a template offers one of the three actions outside `nav-action`.

Not built (user): any backlog row, Copy as Markdown, auto-open DevTools, the npm helper, the host-permission prompt. No new dependency.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-theme`: one navigation action button style on every surface.

## Impact

- New `src/sidebar/components/nav-action.ts|html` (no paired CSS: shared component), registered in `src/sidebar/main.ts`, `src/panel/main.ts` and `src/sources/main.ts`; its style in `src/sidebar/styles/` (imported in order by `sidebar-app.css`).
- Templates: `src/sidebar/components/inspector-view.html`, `stack-trace.html`; `src/panel/tabs/messaging-tab.html`, `timeline-tab.html`, `router-tab.html`, `services-tab.html`, `resources-tab.html`, `profiler-tab.html`, `leak-check.html`, and their CSS where it styled these buttons.
- Tests that find these buttons by text (`'Open in editor'`, `'Open in Sources'`) move to their aria-labels; e2e helpers in `e2e/tests/*` likewise.
- Docs: guide and Antora wording that names the buttons; docs screenshots of Messaging, Timeline, Router, Services, Resources, Profiler, Store and the inspector regenerated.
