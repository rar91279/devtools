## Why

The Console already knows the selected components as `$au0`…`$au4`, but the way back is missing: a developer who holds an element or a view-model in the Console (`$0`, a breakpoint variable, a `console.log` result) cannot ask the Aurelia panel to show it. In the other direction, Evaluate prints a flat `<pre>` while the Console has a real object viewer (`backlog.md` deferred-round-3 #10, round-8 candidate 7, `ux-audit-round-7.md` finding 12).

Roadmap feature id: `console-interop` (roadmap "Next: round 9", item 3; architecture §15 R9-3).
Dependencies: `console-references` (`$auN`, page console logger), `devtools-panel` ("Open in Aurelia panel" path, `panel.show()`), `component-inspector` (Evaluate), `frame-selection`; round 8 `devtools-link-handler` (also edits `src/devtools/devtools.ts`).

## What Changes

- `inspectAurelia(target)` in the page: takes an element, a component view-model or a controller, brings the Aurelia panel to the front and selects the component in Components; returns a short sentence for the Console.
- Evaluate gets "Log result to console", which logs the expression's value with the page console (full object viewer), and a hint naming the component's `$auN`.
- Aurelia 1 and 2.

Out of scope: a bare `$au` alias, Console autocompletion, selecting in the Elements pane, iframes the panel cannot inspect.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `console-references`: ADDED `inspectAurelia`, `logExpression`.
- `devtools-panel`: ADDED inspect requests from the page.
- `component-inspector`: ADDED Log result to console and the Console hint in Evaluate.

## Impact

- Hook: `console-refs.ts` (`inspectAurelia` definition, ownership rule), `install.ts` (`logExpression`, resolve target to an id, post an `inspect-request` batch outside the streaming gate).
- `types.ts`: hook event kind `inspect-request` (`{ componentId: string }`); `OpenPanelMessage.frameUrl?: string | null`.
- `src/devtools/devtools.ts`: on an `au-devtools:events` runtime message from the inspected tab with an `inspect-request`, call `panel.show()` and send `OpenPanelMessage { componentId, frameUrl }`; keep it for the panel's first `onShown` if the panel window does not exist yet.
- `panel-app.ts` (`onOpenPanel` switches frame when `frameUrl` differs), `inspector-view.ts|html` (button, hint), `sidebar-debug-host.ts` (`logExpression`).
- Tests: `console-refs` hook spec, devtools page unit, `panel-app`, `inspector-view` unit specs; e2e `console-references-devtools.spec.ts`.
- No new dependency, no manifest change.
