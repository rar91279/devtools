## Why

"Reload and profile" on an Aurelia 1 app records components only after the root composed: the app's start, often the slowest moment of a v1 app, and its template compiles are missing. The guide lists this as an Aurelia 1 limit.

Roadmap feature id: `v1-app-start-profile` (roadmap "Next: round 25", item 3; closes backlog #104). Dependencies: after `v1-router-hook-owners` (reuses `wrapV1RouteViewModels`; both touch `profiler.ts` `wrapV1`); before `v1-scope-chain-repeat` (both touch `install.ts`).

## What Changes

- On an armed Reload and profile, a hook-side start-up trap catches aurelia-framework's `host.aurelia = aurelia`, which runs before the root is composed.
- With that `Aurelia` instance the profiler wraps template compiles, routed view-models and custom element creation through the app's container, and `Controller.prototype` from the first controller created, so the root activation and app-start compile rows are recorded.
- The `aurelia-composed` adoption stays as the fallback.

## v1 behaviour

Aurelia 1 only. Aurelia 2 keeps its first-controller trap.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Aurelia 1 profile from startup", "Aurelia 1 start-up trap is narrow".

## Impact

`src/hook/startup.ts` (`trapV1Aurelia`), `src/hook/install.ts` (armed block), `src/hook/profiler.ts` (`wrapV1` split, `adoptV1App`), unit tests; e2e on the Aurelia 1 fixture. No pre-hook change (the reload injects the hook before page scripts), no permission, dependency or new hook method visible to the panel.
