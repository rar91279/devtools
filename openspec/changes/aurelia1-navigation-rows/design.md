# Design

## Context

`router-v1.ts` subscribes to `router:navigation:processing|success|canceled|error` and maps them to `au:router:navigation-start|end|cancel|error` events for Router History (with `fragment`, query, redirect). `timeline.ts` records v1 navigation as `pushState`/`replaceState`/`popstate` rows (`timeline.ts:435-442`) and `navigationTitle` (`timeline.ts:59-64`) titles v2 router rows.

## Decisions

**D1 Source.** `timeline.ts` maps the `router:navigation:*` publishes its existing publish patch sees with `v1NavigationEvent` from `router-v1.ts`, the mapper the Router History tap uses (no second tap on the event aggregator; navigation ids are shared, so Show in Router finds the History item) and records them as v2-shaped navigation rows: same `title` (`navigationTitle`), same `detail` (`path`, `instructions`, `trigger: null`, `id`, `error`, `redirectedFrom`).

**D2 Routed component.** On the end row: `router.currentInstruction`, descend through `viewPortInstructions[*].childNavigationInstruction` to the deepest instruction; its `viewPortInstructions[*].controller.viewModel` is resolved to a component id through the v1 registry (`v1.ts`); `detail.components` lists the names from the root, joined with " > ".

**D3 Suppress duplicates.** As built: `aurelia-history-browser` pushes the URL before the router publishes `processing` (in a microtask of the same task), and Back's `popstate` reaches the hook's listener after the router finished. So a history row is held until the next task and dropped if `processing` comes first; from `processing` until the task after `complete` the history wrappers record nothing. A `pushState` from app code outside a router navigation still gives today's row, one task later. The Performance track keeps its zero-width history marks (round-14 item 13).

**D4 Messages.** `router:navigation:*` publishes stay framework channels (unchanged; not Messages rows by default).

## Copy

Identical to Aurelia 2: "Navigating to /users/1", "Navigated to /users/1", "Navigated to /users/1 (redirected from /old-users)", "Navigation to /users/9 cancelled", "Navigation to /fail failed: <error>". Event section: Path, Trigger, Components.

## Risks

Child routers publish on the same aggregator: the deepest-instruction walk covers them; a `pushState` from a child router outside the flag window still shows as a history row (documented).
