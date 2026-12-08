# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Hook

- [x] 1.1 Failing unit first (D1): a v1 snapshot from fakes has `componentId` on the active node and on an active child-router node, none on inactive nodes. Record the failing output.
- [x] 1.2 Implement D1 in `router-v1.ts` (`Deps.getInstanceId`, `routeNodes`) and pass `getInstanceId` from both `router.ts` call sites.
- [x] 1.3 Failing unit (D2): `extractRouteInfo` on a v1 routed controller without `routeConfig` returns the node's path and params; with `routeConfig` the old answer.
- [x] 1.4 Implement D2 in `component-extras.ts`.

## 2. E2E

- [x] 2.1 Aurelia 1 fixture: `/users/1`, select `user-detail`: Route section shows `/users/1` and `id 1`; Show in Router selects `users/:id` with no fallback announcement. Run three times.
- [x] 2.2 `router-tab`, `router-devtools` and `inspector-links-devtools` stay green.

## 3. Close

- [x] 3.1 User guide and Antora page: the Route section and Show in Router on Aurelia 1 (remove any "needs routeConfig" wording).
- [x] 3.2 Sync specs `router-inspection`, `component-inspector`; `openspec validate v1-route-of-component --strict`.
- [x] 3.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 3.4 `bun run build` so `dist/` is current.
