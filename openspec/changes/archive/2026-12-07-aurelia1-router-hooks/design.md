# Design

## Context

`buildV1Snapshot` (`src/hook/router-v1.ts`) sets `hooks: null` on every node; `getRouteSource` (`src/hook/router.ts`) returns "Not available for Aurelia 1"; `router-tab.html` renders Hooks only `if.bind="!isV1Router"`; `openSourceReason` returns "Not supported in Aurelia 1" on v1. `RouteHookName` holds only the v2 names; `RouteHookInfo.source` is `'component' | 'lifecycle'`. Aurelia 1 facts (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules/aurelia-router/dist/native-modules/aurelia-router.js`): `RouterConfiguration.addAuthorizeStep` … `addPostRenderStep` (`:388-415`) add to slots of `router.pipelineProvider` (`:1992`), whose `steps` (`:1894-1906`) hold four `PipelineSlot`s with `slotName` and `steps` (`:1877-1885`; a class or an instance with `run`); `router.currentInstruction` (`:582`); `viewPortInstructions[*].component.viewModel` (`:94`, `:1472`); the router calls `canActivate`, `activate`, `canDeactivate`, `deactivate` on the view-model by name (`:1627`). Fixture: route `users/:id` (name `user`, `UserDetail` with `canActivate` and `activate`), lazy route `reports`; no pipeline step yet.

## Decisions

**D1 Contract.** `RouteHookName` adds `canActivate`, `activate`, `canDeactivate`, `deactivate`, `authorize`, `preActivate`, `preRender`, `postRender`; `RouteHookInfo.source` adds `'pipeline'`.

**D2 Pipeline steps.** The root `/` of a v1 snapshot gets `hooks`: for each slot of `router.pipelineProvider.steps` with a `slotName` among the four, in pipeline order, one entry per step `{ name: slotName, owner: <class name>, source: 'pipeline' }`; the class name is `step.name` for a function, `step.constructor.name` for an instance. No steps: `hooks: []` ("No hooks").

**D3 Route hooks.** The active route (and an active child-router route) gets `hooks` from the first viewport instruction's `component.viewModel`: each of the four names implemented on it, owner its class name, `source: 'component'`. Every other route keeps `hooks: null`. The hook never loads a route module.

**D4 Sources.** `getRouteSource` serves v1 from the same walk: target `null` → `v1ComponentType` of the active view-model; a hook index → the view-model method or the step's `run` (prototype `run` for a class), through `originalOf`. An inactive route answers "Component is not loaded yet"; a redirect "Redirect routes have no component".

**D5 Panel.** The Hooks section shows on v1. A pipeline entry's owner reads "<owner> (pipeline)", like "(lifecycle)" on v2. For a v1 route with `hooks: null` the Hooks text is "Hooks are shown while this route is active." and Open in Sources is disabled with the title "Open the route first: Aurelia 1 keeps only the active route's component". "Not supported in Aurelia 1" is removed.

**D6 Fixture.** `app.js` adds `class AuthorizeStep { run(instruction, next) { return next(); } }` with `config.addAuthorizeStep(AuthorizeStep)`.

## Copy

- "<owner> (pipeline)"
- "Hooks are shown while this route is active."
- "Open the route first: Aurelia 1 keeps only the active route's component"
- Removed: "Not supported in Aurelia 1", "Not available for Aurelia 1" (`getRouteSource`).

## Risks

Pipeline steps added to a child router's own provider are not listed (the root lists the app router's). A route left before the panel opened shows no hooks until it is active again (ASK USER default: active route only).
