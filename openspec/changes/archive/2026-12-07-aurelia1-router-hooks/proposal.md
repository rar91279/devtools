## Why

On Aurelia 1 the Router detail has no Hooks section and Open in Sources is disabled with "Not supported in Aurelia 1", so a v1 user cannot see what runs on navigation (pipeline steps, the routed view-model's hooks) or jump to the routed class. Aurelia 1 parity part 1 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-router-hooks` (roadmap "Next: round 18", item 3; architecture §24 R18-3).
Dependencies: `aurelia1-component-source` (`v1ComponentType`).

## What Changes

- The v1 snapshot lists the app router's pipeline steps (authorize, preActivate, preRender, postRender) on the root `/` and the active view-model's `canActivate`, `activate`, `canDeactivate`, `deactivate` on the active route.
- Open in Sources works for the active route's class, its hooks and the steps' `run`.
- Routes that are not active keep `hooks: null` with v1 texts; the hook never loads a route module.
- "Not supported in Aurelia 1" is removed. The v1 fixture gets an `AuthorizeStep`.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `router-inspection`: MODIFIED "Aurelia 1 router"; ADDED "Aurelia 1 route hooks", "Aurelia 1 route sources".
- `panel-router-tab`: MODIFIED "Unsupported state"; ADDED "Aurelia 1 hooks section".

## Impact

`src/hook/router-v1.ts` (`buildV1Snapshot`, v1 sources), `src/hook/router.ts` (`getRouteSource`), `src/shared/types.ts` (`RouteHookName`, `RouteHookInfo.source`), `src/panel/tabs/router-tab.ts|html`, `e2e/fixtures/aurelia1-app/src/app.js` (`AuthorizeStep`), unit tests, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Router", "Aurelia 1 limitations"; Antora `router.adoc`, `aurelia-1.adoc`.
