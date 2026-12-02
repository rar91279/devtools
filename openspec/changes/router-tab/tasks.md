# Tasks

Preconditions: `main-world-early-hook`, `aurelia-panel-shell`, `controller-component-tree`, `overlay-highlight-and-reveal` and `app-timeline-tab` have landed. Order: test first (red), then implement (green). Unit tests: `npx jest --config jest.config.mjs`. Baseline is 244 plus the tests of the earlier changes, and it must stay green after every group.

## 1. Fixture with @aurelia/router

- [ ] 1.1 Add `@aurelia/router@2.0.0-rc.2` to `e2e/fixtures/aurelia-app/package.json` and install it. Verify `npm run build` in the fixture succeeds.
- [ ] 1.2 Add `HomePage` (holding today's counters, user cards and buttons, same markup), `AboutPage`, `UserDetail` (`users/:id`, title `User`, data `{ section: 'users' }`), `nav-bar` (resolves `ICurrentRoute`, shows path, `load` links to `/about` and `/users/1`), `static routes` on `App`, `<au-viewport>`, and the `?noRouter` flag in `main.ts` (design D9). Verify `/users/2?tab=posts` renders `UserDetail` in `vite preview`.
- [ ] 1.3 Run the existing Playwright suite against the new fixture. Verify it is as green as before the fixture change, fixing only selectors that moved under `HomePage`.

## 2. Contracts

- [ ] 2.1 Add the `// router-tab` block to `src/shared/types.ts`: `RouteNodeInfo.id`, `RouteNodeInfo.componentId?`, and the `AureliaHooks.getRouterSnapshot?` / `routerLoad?` signatures (design D7). `RouterNavigationEvent` is unchanged. Verify `npx tsc --noEmit -p tsconfig.json` passes.
- [ ] 2.2 Verify that the Architect has already updated `docs/team/architecture.md` §4.1 to `routerLoad(path): boolean | { error }` and §4 to `RouteNodeInfo.id` / `componentId?` (design D7). Do not edit the doc; if it is not updated, stop and report.

## 3. Hook: router discovery and snapshot (`src/hook/router.ts`)

- [ ] 3.1 Write `tests/hook-router.spec.ts` (red) with fake containers and resolvers (shape as in the `di.ts` tests), passed as the design D2 input `AppRecord[]` (`{ aurelia, container, host, version }`, as returned by `getAppRecords()`). Cover `findRouter`: `IRouter` with `routeTree` gives ok, without `routeTree` gives `unsupported`, only `version: 1` records give `unsupported`, a v1 record next to a v2 record with a router gives ok, no `IRouter` gives `no-router`, an empty list gives `no-router`, and a router in the second record's container is found. Verify the tests fail.
- [ ] 3.2 Implement `findRouter` with `di.getByName` only. Verify 3.1 is green, `grep -n "_resolvers\|_resolver\b" src/hook/router.ts` finds nothing, and `grep -n "pre.apps\|\$aurelia" src/hook/router.ts` finds nothing (roots only via `getAppRecords()`).
- [ ] 3.3 Add red tests for `buildSnapshot` with fake `RouteNode`s. Cover:
  - the active node fields (`params`, `queryParams` from `URLSearchParams`, a function title, `data` sanitised);
  - the inactive siblings from `context.routeConfigContext.childRoutes`, including a `LazyRoute`/`Promise` entry giving `(lazy)` with `component: null`;
  - stable `id`s;
  - `isNavigating`;
  - `current` from `ICurrentRoute`, and the fallback from `currentTr.finalInstructions.toPath()` and `location`;
  - `componentId` matched by definition and `IRouteContext` (design D4);
  - a throwing `routeTree` getter giving `{ error }`;
  - `JSON.stringify` round-trip equality.
- [ ] 3.4 Implement `buildSnapshot` (design D3–D5). Verify 3.3 is green.
- [ ] 3.4a Write the snapshot cases of `e2e/tests/router-hook.spec.ts` now: the first four checks listed in 4.5 (`ok` on `/users/2?tab=posts`, inactive siblings, `componentId` match, `?noRouter`). Run them against the prod build and verify they fail (no `getRouterSnapshot` on the hook).
- [ ] 3.5 Wire `getRouterSnapshot` into `hooks` in `install.ts` as a call-site addition only, wrapped in try that returns `{ error }`. It calls `findRouter(getAppRecords())`. Verify Jest is green, the build `npm run build` succeeds, and the 3.4a cases are green.

## 4. Hook: navigation tap, routerLoad

- [ ] 4.1 Add red tests with a fake EA (`subscribe(channel, fn)`) and a spy `emit`. Cover:
  - the four channels each call `emit('navigation', evt)` once, with `channel`, `id`, `instructions` string and `trigger`;
  - an error event carries an `error` string from `Error`, string and object inputs;
  - installing twice subscribes once;
  - the tap calls nothing but `emit` (no Timeline write);
  - no pre-hook, app found by scan, tap installed: with `pre` undefined and one host element carrying `$aurelia.container` with a fake EA, `installRouterTaps(getAppRecords(w, undefined), emit)` installs the tap, and a published router event reaches `emit`;
  - `installRouterTaps` skips `version: 1` records and, called twice, subscribes once.
- [ ] 4.2 Implement `installRouterTap` and `installRouterTaps` (design D1, D6). In `install.ts`, add a new call `router.installRouterTaps(getAppRecords(), stream.emit)` at install and again on each `app-started` (`installRouterEventTap` was already deleted by `app-timeline-tab`). Verify 4.1 is green, `grep -rn "hooks.Aurelia\|installRouterEventTap\|timeline\|pre.apps\|\$aurelia" src/hook/router.ts` finds nothing, and `install.ts` has no `pre.apps` loop for the tap.
- [ ] 4.3 Add red tests for `load`:
  - a non-empty string calls `router.load` and returns `true`;
  - `''`, whitespace and non-strings return `{ error }` without calling `load`;
  - no router returns `false`;
  - a rejected `load` promise is caught (no unhandled rejection with jest `process.on('unhandledRejection')`).
- [ ] 4.4 Implement `load` and verify 4.3 is green. Then add the `routerLoad` checks of 4.5 (`routerLoad('/users/2')` changes the URL, `routerLoad('/nope')` pushes an error event) to `e2e/tests/router-hook.spec.ts` and verify they fail. Wire `routerLoad` into `hooks` and verify they pass.
- [ ] 4.5 Complete Playwright `e2e/tests/router-hook.spec.ts` (inject `dist/build/hook.js` as in ARCH §8). The snapshot checks come from 3.4a and the `routerLoad` checks from 4.4, both written red first. Write the two streaming checks before the 4.2 call site is built, and verify they fail. The file covers these checks:
  - `getRouterSnapshot().status === 'ok'` on `/users/2?tab=posts`, with the `users/:id` node's params, query, component and `active`;
  - siblings are inactive;
  - `componentId` matches a `user-detail` node in `getComponentTreeV2()`;
  - `?noRouter` gives `no-router`;
  - `routerLoad('/users/2')`, then `expect(page).toHaveURL(/\/users\/2$/)`;
  - `routerLoad('/nope')` produces a navigation-error event and no `pageerror`;
  - with streaming on and Timeline recording off, navigating pushes `navigation` events;
  - with Timeline recording on, navigating to `/about` adds exactly one `navigation-start` and one `navigation-end` row to `getTimeline()` (no duplicates from the tap).

  Verify it is green.

## 5. Host

- [ ] 5.1 Add red tests in `tests/sidebar-debug-host.spec.ts` for `getRouterSnapshot()` and `routerLoad(path)`. Cover the eval string, the arg embedded via `JSON.stringify` (including a path with quotes and `');alert(1);('`), and `{ error }` and exception passthrough.
- [ ] 5.2 Implement both methods with the existing typed eval helper. Verify 5.1 is green.

## 6. Router tab UI (`src/panel/tabs/router-tab.{ts,html,css}`)

- [ ] 6.1 Write `tests/router-tab.spec.ts` (red) with a fake host and events, covering the view-model behaviour:
  - status `no-router` and `unsupported` notices;
  - a first load showing "Loading routes..." after 300 ms;
  - auto-selecting the deepest active node;
  - stale selection with "Select current route";
  - history rows from `navigation` events, with kinds as text, end duration `end.t - start.t` by `id` (the `HookEvent.t` values), error message, the count label and the empty text;
  - a re-pull coalesced to one per 100 ms on end, cancel and error;
  - no pulls after `au-devtools:visibility` with `visible: false`, resumed on `visible: true`;
  - `{ error }` giving an alert plus Retry, with the last good header kept;
  - Navigate: trimmed value, Go disabled when empty, the cancelled and failed result lines correlated by the next start `id`, the line cleared on edit, and "did not start" after 5 s with fake timers.
- [ ] 6.2 Implement the view-model and template per `docs/team/ux/router-tab.md` §1–§3. Reuse `tab-bar`, `split-pane`, `tree-view`, `state-notice` and `property-list editable.bind="false"`. History rows use the shared Timeline row class, moved to shared CSS if needed. Use only `tokens.css` tokens. Verify 6.1 is green.
- [ ] 6.3 Add tests, then the implementation, for "Select in Components": an active route calls the shell's `selectComponent(componentId)` (specified by `controller-component-tree`); an inactive route gives `aria-disabled="true"` and the title "Route is not active". Active rows carry `highlight-source.bind="componentId"` (from `overlay-highlight-and-reveal`; no own listeners, no direct `highlight` call): hover or focus on an active row requests its id through the shared `HighlightService`, leave or blur clears it, and inactive rows (no `componentId`) request nothing. Verify the Jest tests are green.
- [ ] 6.4 Add the accessibility and keyboard behaviour from UX §4–§5:
  - `role=tree` named "Routes";
  - `aria-current="location"` on the deepest active node only;
  - the hidden "active" description;
  - the input `aria-label="Navigate to path"`;
  - Enter and Escape on the input;
  - Shift+Enter prefill;
  - Alt+C;
  - the tab order.

  Verify with Jest on the rendered component: roles and attributes, and exactly one `treeitem[tabindex="0"]`.
- [ ] 6.5 Add the container-query narrow layout: stacked below 720 px, compact below 400 px with the component column hidden and the header collapse order. Verify through Playwright in 7.1.

## 7. Playwright acceptance (panel bridged to fixture)

- [ ] 7.1 Add `e2e/helpers/panel-bridge.ts` (owned by this change, design D10): stub `chrome.devtools.inspectedWindow.eval` and `tabId` in `panel.html` to evaluate in the fixture tab, inject the hook, call `hook.setStreaming(true)` in the app page (after injection and after each reload; the panel never calls it, controller-component-tree D0) so pushed events flow, and dispatch `au-devtools:visibility` `{ visible: true }` on the panel window so the tab pulls. Write `e2e/tests/router-tab.spec.ts` with one test per acceptance criterion:
  1. Navigate the fixture to `/users/1` and open the Router tab. Expect `role=tree[name="Routes"]` with treeitem `users/:id` with `aria-current="location"`, inactive `about` without it, component `user-detail` text, and the header containing `/users/1`.
  2. Click the in-page `about` link. Expect the tab to update (`about` gets `aria-current`) and the History tab to show `start` and `end` rows. Then enable Timeline recording and navigate again: the Timeline tab's Navigation layer shows `navigation-start` and `navigation-end` rows. Also navigate to `/nope`: an `error` row appears.
  3. Select `users/:id` on `/users/2?tab=posts`. Expect the regions Route, Params (`id` `"2"`), Query params (`tab` `"posts"`), Data (`section`) and the title. "Select in Components" sets `aria-selected="true"` on the Components tab and selects `user-detail`.
  4. Fill "Navigate to path" with `/users/2` and press Enter. `expect(appPage).toHaveURL(/\/users\/2$/)`.
  5. On `?noRouter`, expect "No router registered" and no `role=tree`. With the bridge reporting `status: 'unsupported'` (stub `getRouterSnapshot`), expect "Not supported in this version".
  6. At a 380 px viewport, expect `scrollWidth <= clientWidth` and the component column hidden. Run once with `.light` and once with `.dark` on `<html>` (role and state assertions only).

  Verify `npx playwright test e2e/tests/router-tab.spec.ts e2e/tests/router-hook.spec.ts` is green.

## 8. Integration checks

- [ ] 8.1 Run the full Jest suite (`npx jest --config jest.config.mjs`), the full Playwright suite and `npm run build`. Verify all are green and the Jest count is at least the previous count plus the new tests.
- [ ] 8.2 Go through the ARCH §10 drift checklist on the diff: no `_resolvers`, `_resolver` or `hooks.Aurelia`; `chrome.*` calls only in `sidebar-debug-host.ts` and `devtools.ts`; `JSON.stringify` args; `{ error }` results; tokens only. Also confirm that the v1 sidebar behaves as before (existing v1 unit tests are green). Record the result in the change notes.
- [ ] 8.3 Run the manual DevTools checklist, since real `inspectedWindow` wiring cannot be tested in e2e. Load the unpacked `dist`, open the fixture and then the Aurelia panel's Router tab. Navigate in the page and through the input, and check that the Timeline Navigation layer shows the rows. Verify each step and note it in the change notes.

## Workflow follow-up

- Before implementation starts, the Architect updates ARCH §4 / §4.1 with the D7 deltas (`RouteNodeInfo.id`, `componentId`, the sync `routerLoad(path): boolean | { error }`). Task 2.2 verifies it.
- Archive the change after review. Local only: no commit, push or PR unless the user asks.
