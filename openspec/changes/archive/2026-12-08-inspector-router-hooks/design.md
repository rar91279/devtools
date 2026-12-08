# Design

## Context

HEAD `f4d8913` (names binding, lines not).

- `component-extras.ts` `extractLifecycleHooks` (:14-41) maps `V1_LIFECYCLE_HOOKS` or `V2_LIFECYCLE_HOOKS` (`lifecycle.ts:6-7`) to `{ name, implemented, isAsync }`.
- `vm-hooks.ts` `ROUTER_HOOKS` (v2) and `V1_ROUTER_HOOKS` (v1).
- `lifecycle.ts` `lifecycleHookSource` (:12-21) allows `V2_LIFECYCLE_HOOKS` + `ROUTER_HOOKS` on v2 and only `V1_LIFECYCLE_HOOKS` on v1.
- `inspector-view.ts` `hookRows` (:1364) and the Lifecycle section in `inspector-view.html` (:274-300): name, `async`, Open in Sources, Open in editor; empty text "This component implements no lifecycle hooks."
- `types.ts` `LifecycleHookInfo` (:210).

## Decisions

**D1 Hook.** `extractLifecycleHooks` appends the router hooks of the version (`ROUTER_HOOKS` or `V1_ROUTER_HOOKS`) that are implemented (a function on the view-model or its prototype chain), each `{ name, implemented: true, isAsync, router: true }`; unimplemented router hooks are not listed (ASK USER default). `lifecycleHookSource` accepts `V1_ROUTER_HOOKS` on v1.

**D2 Inspector.** `hookRows` keeps the order (lifecycle, then router) and passes `router`; the row shows a muted "(router)" after the name (the existing `hook-async` style family, plain text, part of the row's accessible name). The header count is `hookRows.length`. The empty text stays when neither kind is implemented.

## ASK USER (recorded default)

- Router hooks appear only when implemented, after the lifecycle hooks, marked "(router)". Default: yes.

## Measurement

Not a recording path. No measurement.

## Risks

- A v1 view-model with a non-router method named `activate` (a plain component, not routed) is listed as a router hook; aurelia-templating's compose also calls `activate`, so the label is still right for v1 `compose` view-models. The guide says "router or compose" for v1 `activate`.
