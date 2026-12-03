# Tasks

Preconditions: `router-tab` and `overlay-highlight-and-reveal` are archived. Order inside each group: test first (red), then implement (green). `bun test` stays green after every group, and `bun run lint` stays at zero warnings. E2E runs with `bun x playwright test --config=e2e/playwright.config.ts` against the production build (`bun run build`).

## 1. Fixture

- [x] 1.1 Add `ReportPage` (`report-page`) and the routes `{ path: 'reports', component: () => import('./pages/report-page'), title: 'Reports' }` and `{ path: 'old-users', redirectTo: 'users/1' }` to `e2e/fixtures/aurelia-app` (design D10). Verify that `/reports` renders `ReportPage` in the fixture preview and that the build emits a separate chunk for it.
- [x] 1.2 Add `canLoad() { return true; }` to `UserDetail`, and a `@lifecycleHooks() class AuditHooks { loading() {} }` registered in the fixture's `main.ts`. Verify `/users/1` still renders.
- [x] 1.3 Run the existing e2e suite. Verify it is as green as before. Fix only selectors or counts that the new routes legitimately change (for example sibling counts), and do not weaken assertions.

## 2. Contracts

- [x] 2.1 Add the `// router-route-details` block (design D1) to `src/shared/types.ts`: `RouteConfigInfo`, `RouteHookName`, `RouteHookInfo`, `RouteSourceTarget`, the new `RouteNodeInfo` fields and `AureliaHooks.getRouteSource?`. Verify `bun run build` type-checks.
- [x] 2.2 Ask the Architect to mirror D1 in `docs/team/architecture.md` §4 and §4.1. Verify that the doc lists `getRouteSource` before group 3 is merged.

## 3. Hook: config, lazy, hooks (`src/hook/router.ts`)

- [x] 3.1 Red tests in `tests/hook-router.spec.ts` with fake `RouteNode`, `RouteConfig`, `LazyRoute` and controllers. Cover:
  - config defaults and the optional keys (`id` only when it differs from the path, `redirectTo`, a function `fallback` as `"ƒ name"`, a function `transitionPlan` as `"ƒ"`);
  - `lazy` for a function factory, a promise, a decorated class (false), and lazy kept after the `LazyRoute` was replaced by its `RouteConfig`;
  - an unloaded `LazyRoute` with its configured path, `component: null`, `hooks: null`, and a spy factory that is never called;
  - component hooks in lifecycle order;
  - lifecycle hooks from `controller.lifecycleHooks` with the class name as owner, ordered after the component hooks;
  - inactive eager routes using the parent controller's lookup;
  - `[]` for a redirect;
  - a throwing `canLoad` getter giving `hooksError` and `hooks: []` while the snapshot stays `ok`;
  - a multi-path raw entry;
  - a `JSON.stringify` round-trip.

  Verify the tests fail.
- [x] 3.2 Implement design D2–D4 in `buildSnapshot`, extending the existing helpers and not rewriting them. Verify that 3.1 is green and that `grep -n "_resolve\|_config\|_promise\|_resolvers" src/hook/router.ts` finds nothing.
- [x] 3.3 Add hook e2e cases to `e2e/tests/router-hook.spec.ts`: on `/users/2`, `users/:id` has `config.viewport === 'default'` and `nav: true`, and its `hooks` include `canLoad`/`user-detail`/`component` and an `AuditHooks`/`lifecycle` entry. `reports` is `lazy: true` with `component: null` and `hooks: null` before the visit, and `report-page` with `lazy: true` after `routerLoad('reports')`. `old-users` has `redirectTo: 'users/1'`. Verify they pass against the production build.

## 4. Hook: source lookup

- [x] 4.1 Red tests: `getRouteSource` returns `Type` with no target, `Type.prototype.canLoad` for the index of `canLoad`, the lifecycle instance method for a lifecycle index, and the fallback function for `'fallback'`. It returns `{ error: 'Component is not loaded yet' }` for an unloaded lazy route (spy factory never called) and `{ error }` for an unknown id, an out-of-range index, a redirect and a throwing router. Verify the tests fail.
- [x] 4.2 Implement `getRouteSource` (design D5) and wire `getRouteSource` into `hooks` in `src/hook/install.ts` as a call-site addition wrapped in try that returns `{ error }`. Verify that 4.1 is green, `bun run build` succeeds, and a new `router-hook.spec.ts` case passes where `getRouteSource(<users/:id id>)` is the same function as `getComponentType(<its componentId>)`.
- [x] 4.3 Red, then green: a test of `SidebarDebugHost.openRouteSource(routeId, target?)` asserting that the eval string calls `inspect(` on `getRouteSource(` with `JSON.stringify` arguments only, and returns `SourceNavResult` (`{ error }` passed through). Verify with `bun test`.

## 5. Shared search cycling

- [x] 5.1 Red tests in `tests/tree-view.spec.ts`: `matchIds` lists the visible matching rows in display order, including matches through badge words, and `matchCount === matchIds.length`. Add red tests for the new `src/sidebar/components/tree-search.ts`: `nextMatch` with steps +1 and -1 wraps at both ends, returns the first match when the current id is gone, and returns null for an empty list. Verify the tests fail.
- [x] 5.2 Implement `matchIds` and `nextMatch` (design D6). Verify that 5.1 is green and that the existing Components tab tests are unchanged.

## 6. Inspector shortcut guard (bug fix)

- [x] 6.1 Red test in `tests/inspector-view.spec.ts`: mount the inspector inside a `[hidden]` container with a selected component, dispatch Alt+O on `window`, and assert `openInSources` was not called. Remove `hidden`, dispatch again, and assert it was called once. Do the same for Alt+E and Alt+S. Verify the test fails.
- [x] 6.2 Add the `host.closest('[hidden]')` guard to `inspector-view.ts` `onShortcut` (design D8). If `console-references` already added it (its task 4.2), keep it and add only the 6.1 cases. Verify that 6.1 is green and that the sidebar inspector tests still pass.

## 7. Router tab UI

- [x] 7.1 Red tests in `tests/router-tab.spec.ts` (fake host) for the tree:
  - search filter and count;
  - Enter and Shift+Enter cycling with wrap, which selects without navigating and keeps focus in the input;
  - Escape twice;
  - the no-match notice and Clear search;
  - the filter kept across a snapshot refresh;
  - Full path labels and persistence, including `localStorage` that throws;
  - `lazy`, `(not loaded)` and `→ target` badges with their accessible words;
  - the live region only on a move or on zero matches.

  Verify the tests fail.
- [x] 7.2 Implement the search row, cycling (through `nextMatch`), Full path and badges in `router-tab.{ts,html,css}`, using getters and the existing classes (design D7, D9), with container queries for <720 px and <400 px. Verify that 7.1 is green and lint is at zero.
- [x] 7.3 Red tests for the detail:
  - Config rows (always present, plus optional keys);
  - a redirect without a `component` row;
  - Hooks rows with owner and count, "None", the lazy text and the redirect text;
  - toolbar and row Open in Sources calling `openRouteSource(id)` and `openRouteSource(id, index)`;
  - `aria-disabled` with a `title` and no host call for lazy and redirect routes;
  - the failure line that clears on the next selection;
  - a `hooksError` section notice with Retry while Config still renders;
  - missing `config`/`hooks` from an old hook rendering empty without an error.

  Verify the tests fail.
- [x] 7.4 Implement the Config and Hooks sections and Open in Sources (design D9). Verify that 7.3 is green.
- [x] 7.5 Red tests for the shortcuts, with listeners on `window`:
  - Ctrl+F and Cmd+F from the tab bar focus "Find route" and switch to Routes;
  - Alt+O calls `openRouteSource` once and the inspector's `openInSources` zero times, with both tabs mounted and the Components tab hidden;
  - with the Router tab hidden, Alt+O and Ctrl+F do nothing;
  - Alt+F, Ctrl+Shift+F, F3 and Ctrl+G are not `preventDefault`ed;
  - Alt+C still selects in Components.

  Verify the tests fail.
- [x] 7.6 Move the tab shortcuts to a `window` listener with the hidden guard (design D8). Verify that 7.5 is green and that the existing router-tab tests still pass.

## 8. End-to-end

- [x] 8.1 Extend `e2e/tests/router-tab.spec.ts` (bridged panel) with one test for each bridged-panel scenario in `specs/panel-router-tab/spec.md`:
  - filter;
  - Enter cycling with wrap while the page URL stays unchanged;
  - Full path `aria-pressed` surviving a panel reload;
  - `reports` badges before and after `/reports`;
  - the `old-users` redirect word;
  - the Config and Hooks regions for `users/:id`;
  - a single click not changing the URL;
  - Ctrl+F with focus on the Router tab button;
  - 380 px with no horizontal scroll, search controls visible and `lazy` visible.

  Verify they pass against the production build.
- [x] 8.2 Add `e2e/tests/router-devtools.spec.ts`, which drives the real DevTools over CDP like `store-devtools.spec.ts`. Open the Aurelia panel and the Router tab, select `users/:id` and activate Open in Sources, then assert that DevTools' selected panel is Sources. Press Ctrl+F in the Router tab and assert that "Find route" is focused. Verify that the test passes.
- [x] 8.3 (Moved to `docs/team/backlog.md` "router-route-details" as a QA manual check.) Manual check in real Chrome, recording the result in the change's verify notes:
  - Open in Sources on the `AuditHooks (lifecycle)` row opens the class method;
  - Alt+F opens the Chrome menu;
  - Ctrl+Shift+F opens DevTools search;
  - F3 and Ctrl+G behave as in Chrome;
  - Alt+O on the Router tab does not open the Components selection.

  Verify by recording the observed outcomes in `docs/team/ux/router-route-details.md` "Not checked" follow-up, or in the change notes.

## 9. Docs

- [x] 9.1 Update the Router tab section of `docs/user-guide.md`: search and its keys, Full path, the badges, Config, Hooks, Open in Sources and Alt+O. Note that `@lifecycleHooks` local to a route that has never rendered are not listed. Verify that the doc names each shortcut exactly as the UI does.
- [x] 9.2 Final check: `bun test`, `bun run lint` and `bun run build` are green, the full e2e suite passes, and `openspec validate router-route-details --strict` passes.

## Implementation notes

- Deviation (1.1, 3.3, 8.1): the fixture runs `@aurelia/router` 2.0.0-rc.2, which calls a `() => import(...)` component factory while it configures the routes (`TypedNavigationInstruction.create`). `LazyRoute`, which keeps the factory uncalled, exists only in the unreleased router source (`tmp/aurelia`, af62886). So the fixture's `reports` route is already resolved before a visit: the e2e cases assert `lazy: true` and the `lazy` badge before and after `/reports`, and `report-page` after. The not-loaded state (`component: null`, `hooks: null`, `(not loaded)`, disabled Open in Sources, factory never called) is covered by the unit tests in `tests/hook-router.spec.ts` and `tests/router-tab.spec.ts`.
- 6.2: the hidden-tab guard was already in `inspector-view.ts` from `console-references`; only the Alt+E, Alt+O and Alt+S cases were added.
- 8.3 is a manual check in real Chrome and moved to `docs/team/backlog.md` under "router-route-details". 2.2 is done: `docs/team/architecture.md` §4 and §4.1 mirror D1.
