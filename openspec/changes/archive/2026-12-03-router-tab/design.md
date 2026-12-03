# Design: router-tab

## Context

See proposal.md for why. This design builds on `docs/team/architecture.md` (ARCH), especially §3 (page side), §4 (contracts), §5 (event streaming) and §7 (v1), and on `docs/team/ux/router-tab.md` (UX) for all UI details. The UX spec is not restated here.

Facts verified in `tmp/aurelia/packages/router/src` (v2.0.0-rc.2, the fixture's version):
- The DI key `IRouter` has friendlyName `'IRouter'` in both `@aurelia/router` and `router-direct`. Only `@aurelia/router`'s `Router` has a public `routeTree` getter (`router.ts:122`). That difference is the discriminator.
- Public members that are not mangled: `Router.routeTree.root`, `isNavigating`, `currentTr` (`finalInstructions.toPath()`), `load()`. `RouteNode` has `path`, `finalPath`, `params`, `queryParams` (a `URLSearchParams`), `data`, `title` (string, function or null), `component` (a `CustomElementDefinition`), `children` and `context`. `IRouteContext` has `routeConfigContext.childRoutes` (an array of `RouteConfig | Promise<RouteConfig> | LazyRoute`). `RouteConfig` has `path` (getter returning `string[]`), `id`, `title`, `data` and `component`.
- `ICurrentRoute` is a JIT singleton (`current-route.ts:11`). It exists, and is updated, only once the app has resolved it. The router itself never resolves it. So the hook cannot rely on it.
- A routed component is created in `routeContext.container.createChild()` (`route-context.ts:514`). The nearest `IRouteContext` found from the routed controller's container is therefore `node.context`.
- `NavigationErrorEvent.error` is `unknown`. `NavigationStartEvent` carries `trigger`. `NavigationCancelEvent` carries `reason`.

## Goals / Non-Goals

**Goals:**
- One pull method (`getRouterSnapshot`), one command (`routerLoad`), and one push stream (`navigation` events). This change writes no Timeline rows (D6).
- Mangling-safe access only (ARCH §1.4). Zero cost while DevTools is closed (ARCH §1.3).

**Non-Goals:**
- `router-direct` and v1 route data, `location-change` rows, editing params, viewport names, more than one router per page (the first app with a router wins; see Risks).
- Changing the sidebar's `getRouteInfo` / `extractRouteInfo` path. It stays as is and is removed in a later change.

## Decisions

### D1. New sibling module `src/hook/router.ts`
It exports pure functions over the objects passed in, so unit tests can test them with fakes:
```ts
// AppRecord = { aurelia, container, host, version: 1 | 2 } from main-world-early-hook's src/hook/apps.ts
export function findRouter(records: AppRecord[]): { router, container } | { status: 'no-router' | 'unsupported' };
export function buildSnapshot(router, container, deps: { getInstanceId, controllers }): RouterSnapshot;
export function installRouterTap(container, emit: (kind: 'navigation', e: RouterNavigationEvent) => void): boolean;  // idempotent via WeakSet of EAs
export function installRouterTaps(records: AppRecord[], emit): void;  // installRouterTap for each version 2 record
export function load(router, path: unknown): true | false | { error: string };
```
`install.ts` only changes at call sites. It adds `getRouterSnapshot` and `routerLoad` to `hooks`. It also adds a new call `router.installRouterTaps(getAppRecords(), stream.emit)` at hook install and again on each later `app-started`. Because `getAppRecords()` falls back to the `$aurelia` scan, the tap is also installed on pages without a pre-hook. The WeakSet of EAs makes the repeated calls safe. `installRouterEventTap` and its `hooks.Aurelia` polling are already gone: `app-timeline-tab` (task 4.2, a precondition of this change) deletes them. *Alternative:* keep logic in `install.ts`. Rejected by ARCH §2 (sibling modules, no growth of the 3.9k-line file).

### D2. Router discovery
App roots come only from `getAppRecords()` (main-world-early-hook D4, `src/hook/apps.ts`). It already handles `pre.apps`, the `$aurelia` scan fallback and v1 records. `install.ts` passes `getAppRecords()` to `findRouter` unchanged, and `router.ts` does not repeat the fallback.

`findRouter(records)`:
- If there are records and none has `version === 2`, return `unsupported` (v1 only).
- Otherwise, for each v2 record, call `di.getByName(record.container, 'IRouter')`. If it is missing, try the next record. If it has no `routeTree` property, return `unsupported` (router-direct).
- If no record had a router (including an empty list), return `no-router`.

The unit-test fakes in task 3.1 are `AppRecord[]` of this exact shape.

This is never cached, because the router can register late (UX §2.2). Lookup is O(apps × container depth) and cheap.

### D3. Tree = active `RouteNode`s merged with configured `childRoutes` (answers UX contract question 2)
`walk(node)` emits a `RouteNodeInfo` for the active node with `active: true`. Its children are:
1. the active `node.children` (walked recursively);
2. one inactive leaf for each entry of `node.context.routeConfigContext.childRoutes` that does not match an active child.

Matching uses the child's `component.name` against the config's resolved component name, then falls back to the path string. For an inactive entry:
- `RouteConfig`: `path = config.path[0] ?? ''`, `component` = definition name or null, `title` only when it is a string, `data`.
- `Promise` or `LazyRoute`: `path = '(lazy)'`, `component: null`.

Inactive leaves have no children, because their child config is not known until the route's context exists. This is a shortcut: deep configured-but-never-visited subtrees are not shown, and the upgrade is to walk `RouteConfig.routes` (`routes` is public).

`RouteNodeInfo.id` is the parent id plus `/` plus the path, which gives a stable selection key across refreshes (UX §3.1: select by path). `queryParams` comes from `Object.fromEntries(node.queryParams)`. The root node's `queryParams` holds the tree-level query. `title` is resolved with `typeof title === 'function' ? title(node) : title` inside a try, so a throwing title becomes null. `data` goes through the existing `sanitizeForTransport`.

*Alternative:* active chain only. Rejected, because the UX shows siblings ("about", "home") as inactive rows, and that answers acceptance "active route marked".

### D4. `componentId` on active nodes (answers UX contract question 1)
The hook builds the tree snapshot's controller list (from `controller-component-tree`'s exported `walkControllers(roots)` in `tree.ts`) once per `getRouterSnapshot` call. Each active node then gets `componentId = getInstanceId(c)` (the controller, as the tree's `buildTree(roots, getInstanceId)` does; keying on the view model would mint different `aui-N` ids and `selectComponent` would match no row) for the first custom-element controller `c` where `c.definition === node.component` and `di.getByName(c.container, 'IRouteContext') === node.context`. Both reads are public or friendlyName-based. A map keyed by `CustomElementDefinition` keeps the lookup O(n). *Alternative:* reach the `ComponentAgent` through `vpa._curCA`. Rejected because the field is mangled.

### D5. `current` header with a fallback
- If `di.getByName(container, 'ICurrentRoute')` exists and has a non-empty `path`, use `{ path, url, title || null }`.
- Otherwise use `path = router.currentTr.finalInstructions.toPath()`, `url = location.pathname + location.search + location.hash`, and `title = document.title || null`.

The fixture resolves `ICurrentRoute` in its nav bar, so e2e covers the main path and unit tests cover the fallback.

### D6. Navigation stream: Router tap for History, Timeline patch for rows (answers UX contract question 3)
Decision, recorded the same way in `app-timeline-tab` D5 ("Coordination") and UX router-tab §3.4:
- `router.ts` owns one `subscribe`-based tap. It only calls `stream.emit('navigation', evt)`. It never writes Timeline rows.
- The `EventAggregator.publish` patch of `app-timeline-tab` stays the only source of Timeline Navigation rows (its requirement "Navigation layer rows": titles are the channel without the `au:router:` prefix).
- Why two mechanisms: Timeline rows exist only while recording is on, but Router History must work with recording off. The tap costs one handler per channel, and nothing is posted while streaming is off (ARCH §5).

`installRouterTap` resolves `IEventAggregator` by friendlyName from the app container. It subscribes to the four channels with one handler, which builds:
```ts
{ channel, id: e.id ?? null, instructions: String(e.instructions?.toPath?.() ?? e.instructions ?? ''),
  trigger: e.trigger ?? null, error?: messageOf(e.error) }
```
and calls `emit('navigation', evt)`. The arrival time is the `HookEvent.t` that `stream.emit` already stamps on every event, so `RouterNavigationEvent` gets no own `t`. Whole-millisecond precision is enough for a History duration, so `performance.now()` is not needed.

`routerLoad` keeps the ARCH return shape but returns synchronously: `true` means started. This is needed because `inspectedWindow.eval` cannot await a page promise. The UI correlates the outcome through the next `navigation-start` id and the matching `end`, `cancel` or `error` event, so no new contract is needed. The page promise gets `.catch(() => {})` to avoid unhandled rejections.

*Alternative:* return `{ ok, error }`. Rejected, because eval cannot deliver the async result.

### D7. Contract additions (`src/shared/types.ts`, block `// router-tab`)
All changes are additive to the ARCH §4 router block:
```ts
export interface RouteNodeInfo { /* ARCH fields */ id: string; componentId?: string }   // + id, + componentId
// AureliaHooks (optional members)
getRouterSnapshot?(): RouterSnapshot | { error: string };
routerLoad?(path: string): boolean | { error: string };                                 // was Promise<boolean> in ARCH §4.1
```
The sync shape is required because `inspectedWindow.eval` cannot await. The Architect updates ARCH §4.1 (`routerLoad(path): boolean | { error }`, `RouteNodeInfo.id` / `componentId`) before implementation starts. Task 2.2 only verifies that update.

### D8. Host and UI
- `SidebarDebugHost` gets `getRouterSnapshot()` and `routerLoad(path)`. Each uses the existing typed eval helper with `JSON.stringify(path)` (ARCH §4.1).
- `router-tab.ts` keeps its view state: `snapshot`, `lastGood`, `selectedId`, `manualSelection`, `history[]` and `pendingLoad`. On `navigation` events with channel end, cancel or error, it pulls a new snapshot, coalesced to one pull per 100 ms (UX §3.5). Pulls stop while the panel is hidden. The tab listens to the shell's `au-devtools:visibility` window event (`detail.visible`), the same signal that drives `debugHost.setActive` (aurelia-panel-shell D10). The panel does not call `setStreaming`; `devtools.ts` does (controller-component-tree D0).
- History duration is `end.t - start.t` for the same `id`, where `t` is the `HookEvent.t` of each pushed event. It is computed in the UI.
- "Select in Components" calls the shell's `selectComponent(componentId)`, which switches to the Components tab and selects the node. `controller-component-tree` owns and specifies this method (requirement "Shell selects a component by id"). `app-timeline-tab` D8 uses the same method.
- Reused components: `tab-bar`, `split-pane`, `tree-view`, `state-notice`, `property-list editable.bind="false"`. History rows use the Timeline row class. If that class is still tab-local, it moves to shared CSS.

### D9. Fixture
- Add `@aurelia/router@2.0.0-rc.2` to `e2e/fixtures/aurelia-app/package.json`.
- `main.ts` registers `RouterConfiguration` unless `location.search` contains `noRouter`.
- `App` gets `static routes`:
  - `{ path: '', component: HomePage, title: 'Home' }`, where the home page hosts today's counters and user cards, so existing e2e selectors stay valid on `/`;
  - `{ path: 'about', component: AboutPage, title: 'About' }`;
  - `{ path: 'users/:id', component: UserDetail, title: 'User', data: { section: 'users' } }`.
- `app.html` gets a nav with `load` links and `<au-viewport>`.
- A `nav-bar` CE resolves `ICurrentRoute` and shows `path`.

`vite preview` serves the SPA fallback, so deep links like `/users/2` load.

As built: the existing sections stay in `App` and `nav-bar` plus `<au-viewport>` follow them (no selector or component id moves), `index.html` gets `<base href="/">`, and `users/fail` throws in `loading` because rc.2 cancels unknown paths instead of failing them (see the notes in tasks.md).

### D10. E2E bridge for UI-to-page acceptance
The criteria "Entering /users/2 changes the page URL" and "navigating the page updates the tab" need the panel to talk to a real page. ARCH §8 says real DevTools wiring cannot be tested, so this change owns a new helper `e2e/helpers/panel-bridge.ts` (no other change creates it). It does the following:
- uses `panelPage.addInitScript` to stub only `chrome.devtools.inspectedWindow` (`eval` goes to an exposed function, which runs `appPage.evaluate(expr)`; `tabId` is the fixture tab id, read from the service worker with `chrome.tabs.query`);
- injects `dist/build/hook.js` into `appPage`;
- turns streaming on: there is no `devtools.ts` in this harness, and under controller-component-tree D0 the panel never calls `setStreaming`, so the bridge calls `appPage.evaluate(() => window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true))` right after injecting the hook (and again after any reload). Without this, no pushed `navigation` events flow. It also dispatches `au-devtools:visibility` `{ visible: true }` on the panel window so the tab's own pulls are active.

Pushed events then arrive over the real content-script `runtime.sendMessage` path to the `panel.html` tab, and the `tabId` filter is exercised for real.

As built: the bridge stubs the panel's debug host methods and forwards the page's pushed batches, like the existing timeline and highlight e2e, instead of stubbing `inspectedWindow`; the host's eval strings are unit-tested.

## Risks / Trade-offs

- [Several apps with routers, or several root routers] → the first app with a router is used. A note in the tab header shows the app index. Multi-router selection is follow-up work.
- [Inactive routes only one level below active nodes] → documented as a shortcut in D3. The upgrade is to walk `RouteConfig.routes`.
- [`ICurrentRoute` missing] → fallback D5. The url may differ from the router's own url when `useUrlFragmentHash` is on; acceptable.
- [`routerLoad` result is asynchronous] → the UI correlates outcome via events (D6). If the start event never arrives within 5 s, the UI shows "Navigation to <path> did not start".
- [Apps started without an `app-started` event (no pre-hook)] → the tap is installed at hook install from the `$aurelia` scan. Apps that start later on such a page get no tap until the next install-time call; acceptable, since the snapshot pull still finds their router.
- [Navigation events before the full hook is installed are lost] → the snapshot is still correct. History starts at DevTools open. Pre-hook buffering of router events is not needed for acceptance.
- [Fixture restructuring could break existing e2e selectors] → the home route keeps the same markup. The existing e2e suite is run before and after the fixture change (task 1.3).
- [`routerLoad` contract drift from ARCH §4.1] → the Architect updates ARCH §4.1 before implementation (D7).
- [Two listeners on the router channels: the Router tap and the Timeline `publish` patch] → by design (D6). They write to different sinks, so no event or row is duplicated.

## Migration Plan

This change is additive: types, hook members, a new `installRouterTap` call site in `install.ts` and a tab that was a placeholder. To roll back, revert the change. `installRouterEventTap` was already deleted by `app-timeline-tab`, so nothing is replaced.
