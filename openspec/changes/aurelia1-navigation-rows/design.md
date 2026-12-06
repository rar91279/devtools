# Design

## Context

`router-v1.ts` subscribes to `router:navigation:processing|success|canceled|error` and maps them to `au:router:navigation-start|end|cancel|error` events for Router History (with `fragment`, query, redirect). `timeline.ts` records v1 navigation as `pushState`/`replaceState`/`popstate` rows (`timeline.ts:435-442`) and `navigationTitle` (`timeline.ts:59-64`) titles v2 router rows.

## Decisions

**D1 Source.** `timeline.ts` takes the mapped v1 events from `router-v1.ts` (one subscriber list, no second tap on the event aggregator) and records them as v2-shaped navigation rows: same `title` (`navigationTitle`), same `detail` (`path`, `instructions`, `trigger: null`, `id`, `error`, `redirectedFrom`).

**D2 Routed component.** On the end row: `router.currentInstruction`, descend through `viewPortInstructions[*].childNavigationInstruction` to the deepest instruction; its `viewPortInstructions[*].controller.viewModel` is resolved to a component id through the v1 registry (`v1.ts`); `detail.components` lists the names from the root, joined with " > ".

**D3 Suppress duplicates.** A flag `v1Navigating` is set on `processing` and cleared on `complete` (or end/cancel/error when `complete` never comes, after one macrotask). While it is set, the history wrappers record nothing. A `pushState` from app code outside a router navigation still gives today's row.

**D4 Messages.** `router:navigation:*` publishes stay framework channels (unchanged; not Messages rows by default).

## Copy

Identical to Aurelia 2: "Navigating to /users/1", "Navigated to /users/1", "Navigated to /users/1 (redirected from /old-users)", "Navigation to /users/9 cancelled", "Navigation to /fail failed: <error>". Event section: Path, Trigger, Components.

## Risks

Child routers publish on the same aggregator: the deepest-instruction walk covers them; a `pushState` from a child router outside the flag window still shows as a history row (documented).
