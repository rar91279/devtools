## Why

The inspector's Lifecycle hooks list shows `binding`, `attached` and the rest, but not the router hooks a routed component implements (`canLoad`, `loading`, `loaded`, `canUnload`, `unloading` on Aurelia 2; `canActivate`, `activate`, `canDeactivate`, `deactivate` on Aurelia 1). Those are where a routed component's slow or refused navigation comes from, and there is no one-click way to open them.

Roadmap feature id: `inspector-router-hooks` (roadmap "Next: round 25", item 6; closes backlog #100). Dependencies: after `v1-route-of-component` (both touch `component-extras.ts`); before `inspector-value-filter` (both touch `inspector-view.ts|html`).

## What Changes

- The hook's lifecycle snapshot also returns the router hooks the view-model implements, marked `router: true`.
- The Lifecycle hooks list shows them after the lifecycle hooks with "(router)", with the same Open in Sources and Open in editor; the header count covers both.
- `lifecycleHookSource` also opens Aurelia 1 router hooks.

## v1 behaviour

Works on Aurelia 1 with `canActivate`, `activate`, `canDeactivate`, `deactivate`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Router hooks in the Lifecycle hooks list".

## Impact

`src/hook/component-extras.ts` (`extractLifecycleHooks`), `src/hook/lifecycle.ts` (`lifecycleHookSource`), `src/shared/types.ts` (`LifecycleHookInfo.router?`), `src/sidebar/components/inspector-view.ts|html` (`hookRows`, the note), unit and e2e tests on both fixtures. No permission, dependency or pre-hook byte; no hook method added.
