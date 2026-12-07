## Why

The round 18 QA report (round 18 passed) left three Aurelia 1 answers that are wrong or missing for the user, one stale main spec, two Senior Engineer review nits and one test-reliability gap:

- On Aurelia 1 the Router tab's root `/` says "The root route has no component", although the app router belongs to the app root component, and Open in Sources is disabled there (QA open item 2).
- Show in Services on an Aurelia 1 component without a host element (a routed page such as `user-detail`, a containerless element such as `plain-note`) always selects Root container, and a routed component that registers its own services (`NewInstance.of`) is not listed in Services at all, because the v1 container tree is built from `el.au.controller` hosts only (QA open item 3).
- An Aurelia 1 listener that handles an event before its view is in the walked tree is remembered as a miss, so its Timeline rows show no component until the next tree change (QA open item 4).
- `openspec/specs/component-overlay` still says `getComponentType` returns `null` on Aurelia 1; round 18 `aurelia1-component-source` made it return the class.
- Review nits: the `showOpenActions` JSDoc in `inspector-view.ts` still names Aurelia 1; `showDependency` parses the inner key name out of the label `Kind.of(X)` with a regex instead of the hook sending it.
- The whole Playwright suite was not re-run after the round 18 QA fix `914b713`.

Roadmap feature id: `round-18-leftovers` (roadmap "Next: round 19", item 6, built first).
Dependencies: round 18 `aurelia1-component-source`, `aurelia1-inspector-di`, `aurelia1-router-hooks`, `aurelia1-events-layer`.

Left out of this change:
- QA open item 1 (no Performance track spans for v1 DOM events): it is round 19 item 3 `aurelia1-performance-track`.
- QA open item 5 (pipeline steps of v1 child routers not listed): not a defect. aurelia-router throws "Pipeline steps can only be added to the root router" for a child router, so a child router has no steps of its own; the app router's steps run for child navigations too and are already listed on `/`.
- QA open item 6 (round 18 changes not archived): a process step done when the user asks for it (as for round 17), not a user-facing or test defect; main specs are already synced.

## What Changes

- The v1 router snapshot names the app root component on `/` and `getRouteSource('/')` returns its class, so Open in Sources and Open in editor work on the root route as on Aurelia 2.
- The v1 Services tree is built from the same controller walk as the Components tree, so routed and containerless components with app registrations are listed, nested by the component tree; `findContainerId` walks the same parents.
- A v1 listener that missed its owner is looked up again after the next v1 `attached` as well as after the next tree change.
- `EnhancedDependencyInfo` gets `registrationName` (the key Services lists); the inspector's Show in Services uses it and the regex goes.
- The stale component-overlay requirement and the `showOpenActions` JSDoc are corrected.
- The whole Playwright suite runs once at the end.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-overlay`: MODIFIED "Component type lookup", "Aurelia 1 custom elements" (v1 type is the class).
- `router-inspection`: MODIFIED "Aurelia 1 route sources"; ADDED "Aurelia 1 root route component".
- `panel-router-tab`: MODIFIED "Aurelia 1 hooks section"; ADDED "Aurelia 1 root route source".
- `service-registry-inspection`: MODIFIED "Aurelia 1 and errors", "Aurelia 1 container lookup"; ADDED "Aurelia 1 container tree".
- `timeline-recording`: ADDED "Aurelia 1 listener owner after attach".
- `di-introspection`: ADDED "Aurelia 1 resolver key registration name".

## Impact

`src/hook/router-v1.ts`, `src/hook/services.ts`, `src/hook/tree.ts` (export the v1 walk), `src/hook/timeline.ts`, `src/hook/install.ts` (`v1Dependency`), `src/shared/types.ts` (`EnhancedDependencyInfo.registrationName`), `src/sidebar/components/inspector-view.ts` (`showDependency`, JSDoc), unit tests, `e2e/tests/aurelia1-devtools.spec.ts` (Router root). User guide "Aurelia 1 limitations" rows Router and Services; Antora `aurelia-1.adoc`, `router.adoc`, `services.adoc`. No new copy except the root route's component name; no fixture change, no new permission, no pre-hook bytes.
