## Why

Round 7 linked stack frames, injected dependencies, the Profiler and the pane's early events (`cross-panel-links`). The inspector still shows container owners, the component's route and its slots as plain text, and the Services detail cannot open the class of the selected registration, although the next step for each is in another tab or panel (`ux-audit-round-7.md` finding 4, `backlog.md` round-8 candidate 4). Candidate 4 is too large for one session, so it is split: this change (4a) covers the links that start in the inspector and in Services; `timeline-store-links` (4b) covers the Timeline and the Store.

Roadmap feature id: `inspector-links` (roadmap "Next: round 8", item 2; architecture §14 R8-2).
Dependencies: round 7 `cross-panel-links` (shell routing pattern `showRegistration`), `workspace-first-sources` (`navigate`, outcome copy), `open-in-editor` (editor targets), `plain-words` (glossary), `component-inspector`, `services-tab`, `panel-router-tab`.

## What Changes

- **Owners to Components.** In the Dependency injection section's "Container hierarchy", each ancestor whose owner component is known becomes a link with the owner's name; it selects that component in Components (panel) or opens the panel with it selected (Elements pane).
- **Route to the Router.** The Route section gets "Show in Router" (panel only): the Router tab opens with this component's route node selected, else the current route.
- **Slots to Elements.** Each slot row with projected content gets "Reveal in Elements" (both surfaces), which selects the first projected node in the Elements panel.
- **Services class to Sources and the editor.** The Services detail header gets "Open in Sources" and "Open in editor" icon buttons for the selected registration's class.
- Aurelia 1: Route and Slots links where those sections show (the hook reads them the same way); owner links and the Services buttons are Aurelia 2 only, where the DI hierarchy and the Services tab exist.

Out of scope: Timeline DOM event target, Timeline navigation rows, Store actions (item 3 `timeline-store-links`); owners of custom attributes; "Log to console" for services.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED owner links, Show in Router, slot Reveal in Elements.
- `services-tab`: ADDED Open in Sources / Open in editor for the selected registration.
- `panel-router-tab`: ADDED showing a component's route from another tab.

## Impact

- Hook: `ContainerInfo.ownerId?` (filled in `extractContainerHierarchy`), new `getSlotNode(componentKey, slotIndex)`, new `getServiceSource(containerId, name)`.
- `types.ts`: `ContainerInfo.ownerId?: string`; `EditorTarget` gains `{ kind: 'service'; containerId; name }` (local to the debug host).
- `sidebar-debug-host.ts`: `revealSlot`, `openServiceSource`, editor lookup for `service`.
- `inspector-view.ts|html`, `panel-app.ts` (`showRoute`), `router-tab.ts` (`showComponentRoute`), `services-tab.ts|html`, `sidebar-app.ts` (owner link opens the panel).
- Tests: hook specs, `inspector-view`, `services-tab`, `router-tab`, `panel-app` unit specs; e2e `inspector-devtools.spec.ts`, `services.spec.ts`, `router-devtools.spec.ts`.
- No new dependency, no manifest change.
