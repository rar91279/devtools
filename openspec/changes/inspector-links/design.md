# Design

## Context

- `extractContainerHierarchy(controller)` returns `{ current, ancestors[] }` of `ContainerInfo { id, depth, isRoot, registrationCount, ownerName? }`; `ownerName` comes from the container's own `au:resource:custom-element:*` key, so it is a definition name, not an instance.
- The Route section shows `RouteSnapshot.currentRoute` and params; the Router tab's `RouteNodeInfo` carries `componentId?`, and `router-tab.selectCurrentRoute()` exists.
- `extractSlotInfo(controller)` lists `au-slot` elements then native `slot` elements under the host; `SlotInfo { name, hasContent, nodeCount }`.
- The Services detail toolbar shows name, lifetime chip and state marker; `serviceRoot(containerId, name)` resolves the instance.
- Reveal and Open in Sources use `navigate(inspectVia|inspectSource(...))`, which calls `inspect()` on what the hook returns; Open in editor uses `sourceTextVia` and `SourceLocator.findFunction`.

## Decisions

**D1 Owner ids.** While walking up from the inspected controller, the hook also walks the controller parent chain (`controller.parent`, public API) and records, for each ancestor container, the instance id (`getInstanceId`) of the nearest controller whose `container` is that container. The root container's owner is the app root controller. `ContainerInfo.ownerId` stays unset when no controller owns it (plain child containers).

**D2 Owner links.** An ancestor with `ownerId` renders its name as `button.link-btn` (text = `ownerName`, or "Root" for the root), `aria-label` and title "Select <name> in Components". Panel: calls the bound `selectComponent(ownerId)` (existing shell path) and focuses the tree row. Pane: `debugHost.openPanel(ownerId)` (existing "Open in Aurelia panel" path). If the component is gone the shell announces "This component is no longer on the page. Select it again." (round 7 copy). Ancestors without `ownerId` and the current container stay text.

**D3 Show in Router.** Panel only (the pane has no Router tab). A `text-btn` "Show in Router" after the route path, `aria-label` "Show <path> in Router". It calls the bound `showRoute(componentId)`; `panel-app` switches to Router and calls `routerTab.showComponentRoute(componentId)`: Routes view, select the node whose `componentId` equals it, scroll it into view and focus it; otherwise `selectCurrentRoute()` and announce "This component has no route of its own. Showing the current route.".

**D4 Slot reveal.** New hook method `getSlotNode(componentKey, slotIndex): Node | HookCallError` with the same enumeration as `extractSlotInfo` (index into that list): the first projected element (`au-slot` children or `assignedNodes()`), else the first projected node, else `{ error: 'empty' }`. The UI calls `debugHost.revealSlot(componentId, index)` = `navigate(inspectSource('getSlotNode', componentId, index))`. Each filled slot row gets an icon button (the inspector header's Reveal icon), `aria-label` "Reveal <slot> slot content in Elements", title "Reveal in Elements". Success announces "Revealed the <slot> slot content in Elements"; `empty` announces "This slot has no content on the page anymore."; other failures use the round 7 navigation copy.

**D5 Services class.** New hook method `getServiceSource(containerId, name): Function | HookCallError`: the resolver's `_state` when it is a function (class or factory, via the mangling-safe `Resolver._state` rule), else the instance's `constructor` when it is not `Object`, else `{ error: 'no-class' }`. Detail toolbar: two icon buttons (the inspector header icons) after the name, `aria-label` "Open <name> in Sources" / "Open <name> in editor", titles "Open the <name> class in Sources" / "Open the <name> class in your editor". Sources: `navigate(inspectSource('getServiceSource', containerId, name))`. Editor: new `EditorTarget { kind: 'service', containerId, name }` through `sourceTextVia('getServiceSource', …)` and `findFunction`, no name fallback. `no-class` announces "<name> is registered as a value, so there is no class to open."; the editor's unavailable reason applies as everywhere.

## Data flow

Inspector snapshot (unchanged pull, plus `ownerId`) -> link -> shell (`selectComponent`, `showRoute`) or debug host (`revealSlot`, `openServiceSource`, `editor.open`) -> `inspectedWindow.eval` -> `inspect()` in the page.

## Contracts (architecture §4)

- `ContainerInfo.ownerId?: string`.
- Hook methods: `getSlotNode(componentKey: string, slotIndex: number): Node | HookCallError`, `getServiceSource(containerId: string, name: string): Function | HookCallError`.
- Debug-host-local `EditorTarget` member `{ kind: 'service'; containerId: string; name: string }`.

## Aurelia 1 vs 2

Owner links: Aurelia 2 (the DI hierarchy is Aurelia 2 only). Show in Router and slot reveal: wherever the Route and Slots sections show (the hook code is version-neutral; Router tab supports v1). Services buttons: Aurelia 2 (Services tab). Unit tests cover a v1 controller shape for `getSlotNode`.

## Performance

No new pull on selection: `ownerId` rides the existing DI snapshot (one extra parent walk, ≤ tree depth). Slot and service lookups run only on click.

## Risks

- A container owned by a controller outside the inspected chain (dialogs, enhance) has no `ownerId` -> plain text, as today.
- `getSlotNode` index drifts if slots change between snapshot and click -> `empty` message; the next snapshot refreshes.
- Services registered by factory functions open the factory, not a class -> acceptable; title says "class", the opened code is the registration's function.

## Out of scope

Timeline and Store links (item 3), owners for custom attributes, Log to console for services.
