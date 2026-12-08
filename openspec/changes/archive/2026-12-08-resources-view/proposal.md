## Why

No place lists what an app registered: custom elements, custom attributes, value converters and binding behaviours. The Services tab shows them only behind a "Resources" chip, off by default, as raw `au:resource:*` keys without kind or owner; on Aurelia 1 they are not DI registrations, so they never show. Explored in `explore-round-21.md` §5 (decision: two slices, shipped in one round).

Roadmap feature id: `resources-view` (roadmap "Next: round 24", item 5; closes backlog #44 and #46). Dependencies: none in code; `resources-used-in` (item 6) builds on it.

## What Changes

- A new panel tab "Resources" after Services. Groups "Custom elements (n)", "Custom attributes (n)" (template controllers marked `tc`), "Value converters (n)", "Binding behaviors (n)". Each row: the resource name; "local to <owner>" for a resource registered on a component's own container; for elements and attributes the number rendered now or "not rendered".
- A Framework toggle (off by default) hides Aurelia's own resources (`if`, `repeat`, `au-compose`, `sanitize`, `debounce`, ...).
- A text filter as in Services.
- Detail: Class, Registered in (container, with Show in Services), Aliases, Open in Sources.
- Hook `listResources()` and `getResourceSource(key)`; never `get` on a resource key.
- Services loses the "Resources" chip; a saved filter with `resource` still loads.

## v1 behaviour

Aurelia 1 through `aurelia.resources` and each rendered view's `ViewResources`: elements, attributes, value converters and binding behaviours, local ones from `<require>` marked "local to <owner>". "Registered in" on Aurelia 1 names the view resources' owner instead of a container; Show in Services is hidden there (no DI registration).

## Capabilities

### New Capabilities
- `resources-tab`: the Resources tab, its hook calls and the Framework toggle.

### Modified Capabilities
- `services-tab`: MODIFIED "Category filters" and "Keyboard and narrow layout" (no Resources chip).
- `devtools-panel`: MODIFIED "Tabs the page can use" (Resources after Services).

## Impact

New `src/hook/resources.ts` (`listResources`, `getResourceSource`), `src/hook/install.ts` (expose), `src/shared/types.ts` (`ResourceRow`, `ResourceList`, hook API members), `src/sidebar/sidebar-debug-host.ts` (two calls), new `src/panel/tabs/resources-tab.ts|html|css`, `src/panel/panel-app.ts` (`PANEL_TABS`), `src/panel/main.ts` (register), `src/panel/tabs/services-tab.ts|html` (chip removed); unit and e2e tests; user guide and Antora page; docs screenshot for the tab. No permission, dependency or pre-hook byte.
