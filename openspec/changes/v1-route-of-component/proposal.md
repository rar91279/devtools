## Why

On Aurelia 1 the inspector's Route section is empty for a routed component unless the app copies `routeConfig` onto its view-model (aurelia-router never sets it), and Show in Router always falls back to the current route with "This component has no route of its own."

Roadmap feature id: `v1-route-of-component` (roadmap "Next: round 25", item 1; closes backlog #88). Dependencies: none; before `inspector-router-hooks` (both touch `component-extras.ts`).

## What Changes

- Active Aurelia 1 route nodes carry `componentId`, the routed controller's `aui-N` id.
- The Route section asks the router tree on both versions when the view-model has no `routeConfig`; path and params come from the route node.
- Show in Router on Aurelia 1 selects the component's own route node (no panel change: `showComponentRoute` already matches `componentId`).

## v1 behaviour

This change is the Aurelia 1 half; Aurelia 2 already works this way.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `router-inspection`: ADDED "Aurelia 1 component id on active routes".
- `component-inspector`: ADDED "Route section from the router on Aurelia 1".

## Impact

`src/hook/router-v1.ts` (`routeNodes`, `buildV1Snapshot` deps), `src/hook/router.ts` (v1 call sites pass `getInstanceId`), `src/hook/component-extras.ts` (`extractRouteInfo`); unit tests; e2e on the Aurelia 1 fixture. No permission, dependency or pre-hook byte; no hook method added.
