# Design

## Context

See proposal.md for the motivation. Current state:
- `src/hook/router.ts` `buildSnapshot` walks `router.routeTree.root`. For active nodes it reads public `RouteNode` fields. For inactive siblings it reads `node.context.routeConfigContext.childRoutes` one level below active nodes, and an unresolved entry is shown as `(lazy)`.
- At af62886 (`tmp/aurelia/packages/router/src/route-context.ts:744-785, 955-1000`), a route whose `component` is a factory function and not a custom element type is held in `childRoutes` as a `LazyRoute` (public `id`, `path`, `title`, `data`, `nav`). After loading, the `LazyRoute` is replaced at the same index by the resolved `RouteConfig`, so the lazy fact disappears from `childRoutes`. A `component: import(...)` entry is held as a `Promise<RouteConfig>`.
- `RouteConfig` (`route.ts:39-51`) has public `id`, `title`, `redirectTo`, `caseSensitive`, `transitionPlan`, `viewport`, `data`, `routes` (the raw child entries as written), `fallback`, `nav` and `component`. `RouteConfigContext.config` is public.
- Router hooks: `component-agent.ts:18-22` (`IRouteViewModel`) and `controller.lifecycleHooks` (public getter, `runtime-html/src/templating/controller.ts:88`). It is a lookup by hook name of `LifecycleHooksEntry { definition, instance }`.
- `inspector-view.ts:175` binds Alt+E/O/S on `window` and checks only `this.component`. Tabs stay attached under `hidden.bind` (`panel-app.html:59`).
- Router tab shortcuts (`router-tab.ts` `onKeydown`) are bound on the tab root, so they miss focus in the tab bar.

Contracts follow `docs/team/architecture.md` §4 (types in `src/shared/types.ts`) and §4.1 (pull methods, arguments embedded with `JSON.stringify`, every call returns `{ error }` instead of throwing, the UI never evaluates page-derived strings).

## Goals / Non-Goals

**Goals:**
- Read config, lazy and hooks through public, unmangled members only (capabilities §0.1).
- Resolve functions for `inspect()` inside the page. Never trigger a lazy import.
- Build search cycling once, reusable by A9 `tree-search-cycling`.

**Non-Goals:**
- Inactive routes deeper than one level below an active node. This keeps the existing `buildSnapshot` limit.
- `@lifecycleHooks` that a not-yet-rendered route registers in its own `dependencies` (see D3).
- Router hooks for Aurelia 1 and `router-direct`.
- `getRouteConfig()` dynamic configs beyond what the resolved `RouteConfig` already holds.
- Any change to the Components tab search. That is A9.

## Decisions

**D1. New types (`src/shared/types.ts`, `// router-route-details` block).**
```ts
export interface RouteConfigInfo { viewport: string; transitionPlan: string; caseSensitive: boolean; nav: boolean; id?: string; redirectTo?: string; fallback?: string }
export type RouteHookName = 'canLoad' | 'loading' | 'loaded' | 'canUnload' | 'unloading';
export interface RouteHookInfo { name: RouteHookName; owner: string; source: 'component' | 'lifecycle' }
export type RouteSourceTarget = number | 'fallback';
// RouteNodeInfo gains: config: RouteConfigInfo; lazy: boolean; hooks: RouteHookInfo[] | null; configError?: string; hooksError?: string
// AureliaHooks gains: getRouteSource?(routeId: string, target?: RouteSourceTarget): Function | { error: string }
```
`architecture.md` §4 and §4.1 get the same entries; the Architect owns that edit.
Alternative: identifying a hook row by name. That was rejected because two `@lifecycleHooks` classes can both implement `canLoad`. The index into the node's own `hooks` is unique, and the page derives it in the same deterministic order.

**D2. Config source.** For an active node, use `node.context.routeConfigContext.config`. For an inactive resolved entry, use the `RouteConfig` itself. For an unloaded `LazyRoute`, there is no `RouteConfig` yet, so the hook uses the matching raw entry from the parent `config.routes` (matched by path) for `viewport`, `caseSensitive`, `transitionPlan` and `redirectTo`, and `LazyRoute.nav`/`id`. Defaults apply: viewport `"default"` when empty, and `transitionPlan` falls back to the router's `options.transitionPlan`. Functions become `"ƒ"` or `"ƒ <name>"`.
Alternative: `RouteNode.recognizedRoute...handler`. It was rejected because it is deeper and partly internal.

**D3. Hooks source.**
- Component hooks: for each name, `typeof Type.prototype[name] === 'function'`, with `Type` from the definition (`node.component.Type`, or `CustomElement` metadata of the resolved config's `component`). Owner is the definition name.
- Lifecycle hooks: `controller.lifecycleHooks[name]` entries, owner `entry.instance.constructor.name`. For an active node, use the routed component's controller (already found by `componentIds`). For an inactive eager route, use the parent route's controller. Its lookup holds every globally registered `@lifecycleHooks`. A child's component-local ones are missed until it renders (shortcut, documented in the code).
- `null` for an unloaded `LazyRoute` or a pending promise, and `[]` for a redirect.
- Every read is wrapped. A throw sets `hooksError` or `configError` on that node only.

**D4. Lazy flag.** `lazy` is true when the raw entry in the parent `config.routes` (matched by path) has a `component` that is a promise, or a function that is not a custom element type. The check is `!CustomElement.isType`, tested without the import as "no `au:resource:custom-element` metadata and no `$au`", the same test as `componentName()`. The flag therefore survives loading, because `config.routes` is never rewritten. An unloaded `LazyRoute` entry in `childRoutes` also sets `lazy: true` directly, and its `path[0]` replaces `(lazy)`. A pending `Promise` entry keeps `(lazy)`, because it has no path.

**D5. `getRouteSource(routeId, target?)`.** It re-walks with the same id scheme, finds the node and returns:
- with no target, `Type`;
- with a number, the function at that index of the recomputed hook list (`Type.prototype[name]` or `entry.instance[name]`);
- with `'fallback'`, a function `fallback`.

It never touches `LazyRoute._resolve`, `component` getters of a `LazyRoute`, or promise entries. A unit test with a spy factory proves this. The host's `openRouteSource(routeId, target?)` evaluates `inspect(h.getRouteSource(<json id>, <json target>))` through the existing `navigate()` helper, the same shape as `inspectVia`, and returns `SourceNavResult`.

**D6. Search cycling, shared.** `tree-view` gains a getter `matchIds: string[]` (visible matching rows, in display order). `matchCount` becomes `matchIds.length`. A pure helper `nextMatch(ids, currentId, step): string | null` in `src/sidebar/components/tree-search.ts` handles the wrapping. If the current id is no longer in the list, it falls back to the first match. The Router tab uses both now, and A9 reuses them in the Components tab.
Alternative: cycling inside `tree-view`. That was rejected because it would move selection policy into a component that "makes no hook calls" and only reports.

**D7. Full path labels.** The router tab maps `RouteNodeInfo` to `TreeItem` and already owns the labels. Full path joins the ancestors' `path` with `/`, skipping the root and empty segments, and an empty own path gets ` (default)`. The setting is stored in `localStorage['aurelia-devtools.router.fullPath']` inside try/catch, like the split size.

**D8. Shortcuts on `window` with a visibility guard.** The Router tab adds a `window` `keydown` listener in `attached` and removes it in `detaching`. It acts only when `!this.host.closest('[hidden]')`. The inspector's `onShortcut` gets the same guard on its own host element, as its first check for every key. This guard is shared with `console-references` D8 (its Alt+L must not log a hidden Components selection): it is one mechanism, and whichever change lands first adds it, while the other only adds its own test cases. Ctrl/Cmd+F matches `event.key` like the other tabs, and Alt+O matches `event.code === 'KeyO'` like the inspector. The tab-root `keydown.trigger` keeps only the tree-local Shift+Enter. Alt+C moves to the window handler so it also works from the tab bar.

**D9. No new component or token.** The Hooks rows use `.section` with `.prop-row` and `.row-action`. Config uses `<property-list editable.bind="false" copyable.bind="true">`. Getters `searchCountText`, `hookRows`, `configProperties`, `openSourceDisabled` and `openSourceTitle` keep the templates plain (CLAUDE.md).

**D10. Fixture.**
- Add `ReportPage` (`report-page`), a lazy route `{ path: 'reports', component: () => import('./pages/report-page') }` and a redirect route `{ path: 'old-users', redirectTo: 'users/1' }`.
- Add `canLoad() { return true; }` on `UserDetail`.
- Add a `@lifecycleHooks() class AuditHooks { loading() {} }` registered in `main.ts`.

The redirect must not change any existing route, so the router-tab e2e keeps passing.

**D11. Test paths.**
- Unit (`bun test`): hook logic against fake routers (`tests/hook-router.spec.ts`), the host eval string (`tests/sidebar-debug-host*.spec.ts` pattern), the tab with a fake host (`tests/router-tab.spec.ts`), the cycling helper and `matchIds` (`tests/tree-view.spec.ts`), and the inspector guard (`tests/inspector-view.spec.ts`).
- Hook e2e (`e2e/tests/router-hook.spec.ts`, the `injectHook` pattern): config, lazy before and after `/reports`, hooks, and `getRouteSource` identity.
- Bridged panel e2e (`e2e/tests/router-tab.spec.ts`): search, cycling, Full path persistence, badges, sections, click-only-selects, Ctrl+F from the tab bar, and 380 px.
- Real DevTools over CDP (new `e2e/tests/router-devtools.spec.ts`, `store-devtools.spec.ts` pattern): Open in Sources switches DevTools to Sources, and Ctrl+F reaches the route search inside the real panel.
- Manual: Open in Sources on a `(lifecycle)` hook row, and the Chrome/DevTools shortcut clash check. The UX spec did not verify either.

## Risks / Trade-offs

- [The raw `config.routes` match by path fails for routes with several paths or a `getRouteConfig()` parent] → Match on any of the entry's paths. Fall back to `lazy: false` for an inactive unloaded entry that is not a `LazyRoute`. A unit test covers multi-path entries.
- [`RouteConfigContext.config` of an active node may reflect the component's own `@route` merged with the parent entry, and the `viewport` may differ from the parent's raw entry] → The hook e2e asserts the fixture's real values. The resolved config is what the router uses, so it is the truthful source.
- [Lifecycle hooks of inactive routes come from the parent lookup and miss component-local registrations] → A `shortcut:` comment in the code. Active routes are exact.
- [`inspect()` on a lifecycle class method may not reveal the source in every Chrome version] → Manual check. The failure line covers a thrown `inspect`.
- [Window-level Ctrl+F in the panel might also open DevTools' find bar] → Same `preventDefault` as the Components tab. The real-DevTools e2e asserts the focus.

## Migration Plan

Additive. Old panels against a new hook ignore the extra fields. A new panel against an old hook (version skew during a reload) sees `config` as undefined. The tab treats a missing `config` or `hooks` as "not available" and renders the sections empty, with no error. No stored data migrates.
