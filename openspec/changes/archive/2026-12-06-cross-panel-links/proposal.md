## Why

Many values shown in one place have their next step somewhere else, but are plain text: a Timeline stack is a `<pre>`, an injected dependency cannot be opened in Services, the Profiler can only jump to Components, and the Elements pane's "1 early event" leads nowhere (`ux-audit-round-7.md` finding 4). Round 7 asks for interoperation between the parts of DevTools.

Roadmap feature id: `cross-panel-links` (roadmap "Next: round 7", item 5; architecture §13 R7-5).
Dependencies: item 1 `workspace-first-sources` (`openSourceSite`, outcome copy), `open-in-editor` (site targets), item 2 (effective root), `timeline-tab-ui`, `services-tab`, `profiler-tab-ui`, `elements-sidebar`.

## What Changes

- **Stack frames are links.** The Timeline detail's stack (errors and any row with a stack) renders as a list of frames; each frame with a URL is a button that opens it in Sources (original first, item 1); Shift+click or Shift+Enter opens it in the editor. Frames from the extension (`hook.js`, `chrome-extension://`) are left out.
- **Injected dependencies link to Services.** In the panel, each Injected row of the inspector's Dependency injection section gets "Show in Services", which opens Services at the component's container with that registration selected.
- **Profiler opens code.** The Profiler detail line gets "Open in Sources" and "Open in editor" for the component class next to "Select in Components" (renamed from "Show in Components" by item 6, whichever lands first).
- **Early events link to the Timeline.** The Elements pane note "1 early event" becomes a link "Show in Timeline" that opens the Aurelia panel on the Timeline tab.
- Aurelia 1: stack frame links and the early-events link work; Show in Services and the Profiler are Aurelia 2 only, as today.

Out of scope (round-8 candidates): container owners to Components, Route to Router, Slots to Elements, Timeline DOM event target to Elements, navigation rows to Router, Services class to Sources, Store action to Timeline.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-tab-ui`: ADDED clickable stack frames.
- `component-inspector`: ADDED Show in Services per injected dependency.
- `profiler-tab-ui`: ADDED Open in Sources / editor in the detail.
- `elements-sidebar`: ADDED Show in Timeline for early events.

## Impact

- New pure `src/shared/stack.ts` (`parseStack(stack): StackFrame[]`), used by the hook's `siteFromStack` too (one parser).
- New shared component `src/sidebar/components/stack-trace.ts|html` (registered in `src/panel/main.ts`; the sidebar does not show stacks today).
- `timeline-tab.ts|html`, `inspector-view.ts|html`, `panel-app.ts` (`showRegistration`), `services-tab.ts` (`showRegistration(lookup, key)`), `profiler-tab.ts|html`, `sidebar-app.ts|html`, `sidebar-debug-host.ts` (`openPanel(componentId?, tab?)`), `devtools.ts` and `types.ts` (`OpenPanelMessage.tab?`).
- Tests: `tests/stack.spec.ts`, `tests/stack-trace.spec.ts`, tab and inspector specs; e2e in `timeline.spec.ts`, `services.spec.ts`, `profiler.spec.ts`, `sidebar.spec.ts`.
- No new dependency, no manifest change.
