# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. No fixture change.

## 1. Stale spec and nits

- [ ] 1.1 Sync `openspec/specs/component-overlay` from this change's delta (v1 `getComponentType` returns the class).
- [ ] 1.2 Fix the `showOpenActions` JSDoc (D5).
- [ ] 1.3 Unit (`tests/`, inspector DI): a v1 dependency `NewInstance.of(ScopedCounter)` has `registrationName` `ScopedCounter`; Show in Services on it calls `showRegistration` with `ScopedCounter`; a dependency without `registrationName` passes its `name`. Implement D4 and remove the regex.

## 2. v1 root route

- [ ] 2.1 Unit (`tests/router-v1*.spec.ts`): with `router.container.viewModel` the app root's view-model, the root `/` has `component` `app` and `getRouteSource('/')` returns its class; with a view-model no root controller holds, the class name; without `container.viewModel`, `component: null` and the old answer.
- [ ] 2.2 Unit (`tests/router-tab*.spec.ts`): a v1 snapshot whose root has component `app`: Open in Sources on `/` is enabled with the label "Open app in Sources".
- [ ] 2.3 Implement D1.
- [ ] 2.4 E2E (`aurelia1-devtools.spec.ts` Router fixture scenario): `/` shows `app` and Open in Sources is enabled.

## 3. v1 Services by the component tree

- [ ] 3.1 Unit (`tests/services*.spec.ts`): a routed v1 component (no `el.au.controller` host, reached through a `router-view` view slot) whose container holds an app registration is listed under its nearest listed ancestor; `findContainerId` for it answers its own id with `own: true`; for a containerless component inside a listed `service-scope`-like parent it answers that parent; with no listed ancestor `root:0`; the existing Own container and Nearest listed scenarios stay green.
- [ ] 3.2 Export the v1 walk from `tree.ts` and implement D2; remove the DOM scan from `collectV1` and `v1ContainerId`.

## 4. Missed listener

- [ ] 4.1 Unit (`tests/hook-timeline.spec.ts`): a v1 listener that handles a click before its view is walkable records no component; after a v1 `attached` on any controller and the view being walkable, the next click names `counter`; without an `attached` or tree change a second miss does not walk again (the round 18 test stays green).
- [ ] 4.2 Implement D3.

## 5. Docs and check

- [ ] 5.1 User guide "Aurelia 1 limitations": Router row adds Open in Sources for the root (the app component); Services row says routed and containerless components with app registrations are listed, nested like the component tree. Same in Antora `aurelia-1.adoc`, and the Aurelia 1 parts of `router.adoc` and `services.adoc` if they repeat it.
- [ ] 5.2 Sync `openspec/specs/router-inspection`, `panel-router-tab`, `service-registry-inspection`, `timeline-recording`, `di-introspection`.
- [ ] 5.3 `bun run build`, then the whole Playwright suite once (headless), because the round 18 QA did not re-run it after `914b713`; report pass count and any flake.
