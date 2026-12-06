# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181). Rebuild the v1 fixture before e2e.

## 1. Hook

- [x] 1.1 Unit (v1 doubles): `startProfiling` returns `recording: true`; `bind` then `attached` on one controller gives one `activate` span with `bind` and `attached` hook spans inside (D1, D2).
- [x] 1.2 Unit: `activate()` returning a promise settling after 30 ms gives a `router-hook` span `activate` with `waiting` 30.
- [x] 1.3 Unit: `stopProfiling` restores `Controller.prototype` and every view-model prototype it patched; a prototype re-wrapped by someone else after us is left in place.
- [x] 1.4 Unit: a `fetch` started inside a v1 `activate` has `request.by.spanId` of that span (D4); the v1 navigation start opens an activity "Navigation to /users/1" (D3); an activity with only a request is named "Activity" (D5).

## 2. Panel

- [x] 2.1 `panel-app` unit: on Aurelia 1 the tab list includes Profiler.
- [x] 2.2 Profiler unit: the legend for a profile without `compile`, `render` and `update` spans has no Templates and Updates buttons; the v1 notice is gone.

## 3. Fixture, E2E

- [x] 3.1 v1 fixture: `server.ts` answers `GET /api/users/<id>` with `{ id, name }` JSON; `user-detail.activate(params)` fetches it; normalize `bun.lock` (no `private-registry.example`).
- [x] 3.2 `aurelia1-devtools.spec.ts`: Profiler tab present; Record, click User 1, Stop: the selected (longest) activity is "Navigation to /users/1" with rows `user-detail` activate, `activate` (Router hooks) and `GET /api/users/1`; Select in Components selects `user-detail`.

## 4. Docs, build

- [x] 4.1 Sync `openspec/specs/profiler-recording`, `profiler-tab-ui`, `devtools-panel`; user guide "Profiler tab" (Aurelia 1 row types) and "Aurelia 1 limitations" (Profiler row); Antora `profiler.adoc`, `aurelia-1.adoc`.
- [x] 4.2 `bun run build`.
