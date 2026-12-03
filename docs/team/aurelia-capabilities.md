# Aurelia runtime capabilities for a Vue-DevTools-class feature set

Owner: Aurelia Inspector. Input for: hook, panel, timeline, router, store specialists.
Sources: `tmp/aurelia` @ af62886 (v2.0.0-rc.2, same as repo `node_modules/@aurelia/*` and the e2e fixture), `src/hook/install.ts`.
v1 notes marked **(v1, from knowledge, not verified in tmp/)**.

## 0. Ground rules every hook author must know

### 0.1 Production builds mangle `_`-prefixed members
`packages/rollup-utils.mjs` runs terser with `mangle.properties.regex: /^_/` for `dist/esm/index.mjs` (prod).
`index.dev.mjs` (picked by the `development` export condition, i.e. `vite dev`) keeps names.
Verified in `node_modules/@aurelia/kernel/dist/esm/index.mjs`: `this._resolvers = new Map` becomes `this.u = new Map`.

- Only **public** members are stable: Controller `parent, children, viewModel, definition, host, location, nodes, container, vmKind, state, isActive, name, bindings, scope, shadowRoot, activate(), deactivate()`.
- Stable-by-namecache (`packages/mangle-namecache.mjs`): `_observerLocator→oL`, `_scope→s`, `_value→v`, `_obj→o`, `_key→k`, `_container→c`, `_callback→cb`, `_hydrate→hS` ... Usable as `x._scope ?? x.s`.
- Reserved (never mangled): `_state`, `_stateSubscriptions`, `__REDUX_DEVTOOLS_EXTENSION__`. So DI `Resolver._state` (the cached singleton instance) is readable in prod.
- `keep_classnames: true`, `keep_fnames: true`: `constructor.name` is reliable (`Controller`, `PropertyBinding`, `ListenerBinding`, `EventAggregator`, `ComputedWatcher`, `Store`, `Router` ...). Use it to identify instances and to reach prototypes for patching. Caveat (app-timeline-tab): this holds for Aurelia's own dist only. An app bundle minified by Vite/esbuild renames the classes again (the e2e fixture has `ListenerBinding` as `Ps`), so match by name first and fall back to the prototype that owns the method on a known instance.

### 0.2 Getting in: the three entry points (v2)
| Entry | API | Notes |
|---|---|---|
| `au-started` / `au-stopped` DOM event | `runtime-html/src/aurelia.ts:273,325,342`: `new CustomEvent(name, { detail: aurelia, bubbles: true })` on the app host | **Best.** A capture listener on `document` sees every app (incl. `enhance()`), even when `$au` is hidden. Needs the hook in the MAIN world **before** start. |
| `host.$aurelia` | `aurelia.ts:257` (`Reflect.set(root.host,'$aurelia',this)`), deleted on stop | Then `aurelia.root.controller` (root CE controller), `aurelia.root.container`, `aurelia.root.host`. |
| `node.$au` refs | `runtime-html/src/dom.node.ts` | `node.$au['au:resource:custom-element']` = CE controller, `node.$au['au:resource:custom-element:<name>']` same, `node.$au['au:resource:custom-attribute:<name>']` = CA/TC controller. Set on host, on `shadowRoot`, and on the **render-location comment** for containerless CEs (`controller.ts:476-493`) and for template controllers (`renderer.ts:393`). |

`refs.hideProp = true` (exported `refs`, user-settable) disables both `$au` and `$aurelia`. Only the `au-started` event (and prototype patches) survive that.
`viewModel.$controller` back-reference: `controller.ts:500,552`. `Controller.getCached(vm)` is static (reach via `rootController.constructor.getCached`).

### 0.3 DI access without imports
Interface keys are objects with `friendlyName` (`kernel/src/di.ts:292-307`), e.g. `'IEventAggregator'`, `'IRouter'`, `'IRouterEvents'`, `'ICurrentRoute'`, `'IRouteContext'`, `'IObserverLocator'`, `'IStoreRegistry'`, `'IStore'`, `'I18N'`, `'IDialogService'`, `'IValidationRules'`.
`container.get('IEventAggregator')` (string) does **not** work. Recipe that survives mangling:
```js
function resolverMap(c){ for (const v of Object.values(c)) if (v instanceof Map) for (const r of v.values()) if (r && r.$isResolver) return v; }
function getByName(c, name){ for (let x=c; x; x=x.parent) { const m=resolverMap(x); if(!m) continue;
  for (const k of m.keys()) if (k && (k.friendlyName===name || k.name===name)) return x.get(k); } }
```
Caveat: a JIT-registered interface appears in the map only after someone resolved it (fine for EA/router/store at runtime).
Class keys work directly: `container.get(StoreClass)` once you hold the class.

### 0.4 Injection timing (biggest current gap)
Today the hook is evaluated by `chrome.devtools.inspectedWindow.eval` only when DevTools opens (`src/devtools/devtools.ts:44-55`). Consequences: no `au-started`, no startup lifecycle/timeline, `__REDUX_DEVTOOLS_EXTENSION__` shim too late, `addEventListener` patch misses existing listeners.
Recommendation: a `"world": "MAIN"`, `run_at: document_start` content script (MV3) that installs a tiny pre-hook (event capture + buffers + Redux shim), then the full hook attaches to it lazily. The existing `detector.js`/`contentscript.js` run in the ISOLATED world and cannot see `$au`/event `detail` objects.

---

## 1. Components tree — Feasibility **High**
Mechanism (v2):
1. Roots from `au-started` events, else scan for `node.$aurelia`. v2 never sets an `au-started` **attribute** (only the event), so `[au-started]` selectors in `detector.ts:51`, `contentscript.ts:33`, `devtools.ts:211` never match; v2 detection today only works via `window.Aurelia` (script-tag builds) or the `$aurelia` scan.
2. Logical tree: `controller.children` (filled by `addChild`, `renderer.ts:253,324,408`: CEs, CAs, template controllers). Synthetic views are **not** in `children`: follow TC view models: `repeat.views` (`template-controllers/repeat.ts:145`), `if.view` (`if.ts:31`), similar for `with`/`switch`/`portal`/`promise`; `au-compose` and router viewports host dynamically-created CEs.
3. Practical hybrid: `TreeWalker(root.host, SHOW_ELEMENT|SHOW_COMMENT)` + descend into `shadowRoot`s, collect nodes with `$au`, parent = nearest ancestor controller via `controller.parent` chain (synthetic views have `vmKind==='synthetic'`, skip or show as fragments).
4. Labels: `controller.definition.name`, `controller.vmKind` (`customElement|customAttribute|synthetic`), `controller.name` (path-like, `controller.ts:98`), `controller.state` (bitflags, `stringifyState`, `controller.ts:1682`).
5. Live updates: `MutationObserver` on app host (cheap) or patch `Controller.prototype.activate/deactivate` (see §3) to emit add/remove.

Existing hook (`install.ts:100-145 getComponentTree`): `document.querySelectorAll('*')` + `getCustomElementInfo` per element. Fragile:
- Misses **containerless CEs** and **template controllers** (refs live on comment nodes) and anything inside **shadow DOM**.
- O(n) full-document scan with per-element `Object.getOwnPropertyNames` each refresh.
- CA detection uses a regex over arbitrary `$au` keys (`install.ts:182-200`); just filter `key.startsWith('au:resource:custom-attribute:')`.
- Node ids derived from DOM path (`createNodeId`) shift when siblings change; the `aui-N` WeakRef registry (`install.ts:24-58`) is the right identity, use it everywhere.

v1: `element.au.controller` (`behavior.elementName`, `viewModel`, `view`), CA controllers under `element.au[attrName]`; `aurelia-composed` event; `host.aurelia`. Tree via DOM scan is acceptable for v1. **(v1, from knowledge)**

## 2. Component inspector (state, bindables, computed, DI, edit) — **High**
- State: `controller.viewModel` own props; bindables: `controller.definition.bindables` (record name→BindableDefinition with `mode`, `attribute`, `callback`).
- Template scope: `controller.scope.bindingContext`, `controller.scope.overrideContext` (repeat locals `$index`, `$first` ... live on synthetic view scopes).
- Observers: `vm.$observers[prop]` (`runtime/src/observation-utils.ts:13-15`, `observer-locator.ts:106`) holds the observer for every observed/`@observable`/bindable prop: `getValue()`, `setValue(v)`, `subscribe({handleChange})`. No locator needed.
- Observer locator if needed: `getByName(container,'IObserverLocator')` or from any binding: `b._observerLocator ?? b.oL`.
- Computed/getters: walk prototype chain for accessors (current hook does this, `install.ts:1656`). `@computed` decorator metadata in `runtime/src/computed-decorators.ts`.
- `@watch`: instances of `ComputedWatcher`/`ExpressionWatcher` in `controller.bindings` (`templating/watchers.ts:33,145`), identify by `constructor.name`; expression via `.ast`.
- Bindings list: `controller.bindings` (PropertyBinding, InterpolationBinding, ListenerBinding, AttributeBinding, ContentBinding, LetBinding, RefBinding ...; `ast`, `target`, `targetProperty`, `mode`). Hook already unparses ASTs (`install.ts:3383`).
- DI: `controller.container` (own per CE), `.parent`, `.root`; registrations via the resolver-map recipe (§0.3).

Edit state: assign `vm[prop] = value`; prefer `vm.$observers[prop]?.setValue(value)` when present so `@observable` callbacks / `propertyChanged` fire consistently. Arrays/Maps/Sets: mutate in place (array observer patches methods).

Existing hook fragile points:
- DI walk reads `container._resolvers` (`install.ts:1766,1993`) and `container._resolver` (1786) → **empty in prod builds** (mangled). Use §0.3.
- `attachPropertyWatchers` (`install.ts:1512-1603`) resolves the observer locator with `Symbol.for('au:resource:observer-locator')` / `'IObserverLocator'` string: neither is a real key, so it **never attaches in v2**. Use `$observers` or `binding.oL`.
- Lifecycle "isAsync" via `fn.toString()` (1640) is a heuristic; fine.
- `extractRouteInfo` (2060) reads `vm.$params/activationParams/routeConfig`: v1-ish guesses; v2 router data is in `IRouteContext`/`RouteNode` (§5).

## 3. Timeline: component lifecycle — **Medium-High**
- Patch `Controller.prototype.activate(initiator, parent, scope)` and `deactivate(initiator, parent)` (`controller.ts:600,844`, public, unmangled). Get the prototype from any controller: `Object.getPrototypeOf(aurelia.root.controller)`. Return value is `void|Promise`: emit start, then end on sync return or promise settle → per-subtree activation duration (initiator includes children).
- Per-hook timing (binding/bound/attaching/attached/detaching/unbinding): hooks are called via mangled internals (`_vmHooks`, `_enterActivating`...). Options: wrap the view-model's own hook methods on its class prototype (`controller.definition.Type.prototype`), lazily per definition. Global `@lifecycleHooks` (`templating/lifecycle-hooks.ts`) would be the clean API but needs the module-private `LifecycleHooks.define` and the lookup is cached per container → not usable from a hook.
- `controller.state` after the fact gives current phase.
- App-level: `au-started`/`au-stopped`; `AppTask` slots (`creating|hydrating|hydrated|activating|activated|deactivating|deactivated`, `app-task.ts`) only via app code (plugin, §9).

## 4. Timeline: DOM/template events and event bus — **High**
- Template events: patch `ListenerBinding.prototype.handleEvent`/`callSource` (`binding/listener-binding.ts:80,97`). Find the prototype from an instance in any `controller.bindings` where `constructor.name==='ListenerBinding'`. Listener is registered as `target.addEventListener(targetEvent, this, options)` (`:121`), so prototype patching covers already-bound listeners too.
- Event bus: patch `EventAggregator.prototype.publish` (`kernel/src/eventaggregator.ts:40-80`) → logs **every** channel incl. router (`au:router:*`), i18n (`i18n:locale:changed`, `i18n/src/utils.ts:6`), app events. Instance via `getByName(c,'IEventAggregator')`; `ea.eventLookup` (public) lists subscribed channels.
- Binding updates ("why did this re-render"): patch `PropertyBinding.prototype.updateTarget/handleChange` and `InterpolationBinding.prototype.updateTarget` (prototype from instances). Cost: hot path, enable only while recording.

Existing hook fragile points:
- `tryPatchListenerBindingPrototype` looks for `globalThis.ListenerBinding`/`au.ListenerBinding` (`install.ts:660-680`): never global in ESM apps. Falls back to wrapping `EventTarget.prototype.addEventListener` (757), which misses every listener bound before injection (i.e. all of them with today's late injection). `isAureliaListener` checks `listener._scope` (mangled to `s` in prod).
- `installRouterEventTap` (`install.ts:1257`) reads `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.Aurelia.container.get({key:'IEventAggregator'})`: `hooks.Aurelia` is **never assigned** (only `Aurelia: undefined` at 78) and `{key:...}` is not a DI key → **router tap is dead code**; gives up after 10×300ms polling.
- Navigation recording via `history.pushState` wrap (1213) works but has no route semantics.

## 5. Router tab — **High** (`@aurelia/router`), **Medium** (`router-direct`)
`@aurelia/router` (`packages/router/src`):
- `IRouter` → `Router` (`router.ts:109`): `routeTree` (`RouteTree.root: RouteNode`), `currentTr` (Transition: `id`, `instructions`, `options`, `trigger`), `isNavigating`, `options`, `load(...)`, `isActive`, `generatePath`.
- `RouteNode` (`route-tree.ts:76`): `path, finalPath, params, queryParams, fragment, data, title, component (CustomElementDefinition), children, context, residue`.
- `ICurrentRoute` (`current-route.ts:11`): `path, url, title, query, parameterInformation` → cheap "current route" header.
- Route config tree: `IRouteContext` (`route-context.ts:72`) per routed CE container: `node`, `root`, `isRoot`, `vpa`, `container`, `getAvailableViewportAgents()`; config side (`route-context.ts:~820-860`): `childRoutes`, `navigationModel`, `path`, `depth`. Get it with `getByName(controller.container,'IRouteContext')`.
- Events (EA channels, `router-events.ts:70-137`): `au:router:location-change|navigation-start|navigation-end|navigation-cancel|navigation-error` (payload classes with `id`, `instructions`, `trigger`, `managedState`, `error`).
- Navigate from devtools: `router.load('path')`.
`router-direct`: EA channels `au:router:router-start|router-stop|navigation-start|navigation-end|navigation-cancel|navigation-complete|navigation-error|navigation-state-change|navigation-navigate` (`router-direct/src/router.ts:1006-1049`, `navigation-coordinator.ts:370`, `navigator.ts:69`); route config less structured.
v1: EA channels `router:navigation:processing|success|error|canceled|complete|child:complete`; `router.navigation` (NavModels), `router.currentInstruction` (`config`, `params`, `queryParams`), `router.routes`. **(v1, from knowledge)**

## 6. Store tab (Pinia equivalent) — **High** for `@aurelia/state`, **High** for `store-v1`
`@aurelia/state` (`packages/state/src`):
- `IStoreRegistry` (`interfaces.ts:52`, `store-registry.ts`): `getStore(name)`; default store also under `IStore` and class key `Store` (`configuration.ts:47-55`). Registry's map is mangled; enumerate names via a patched `registerStore` or by trying `'default'`.
- `Store` (`store.ts`): public `name`, `getState()` (Proxy in dev: unwrap carefully), `dispatch(action)`, `subscribe({handleStateChange(state, prev)})`, `registerMiddleware(fn, 'before'|'after')`.
- Action log: patch the instance's `dispatch` or register an `'after'` middleware `(state, action) => { log(action,state); }` (official API, sees each action with resulting state). State edit / time travel: no public `setState`; dispatch a custom action is not possible without a handler → use the Redux channel below.
- **Redux DevTools channel**: `configuration.ts:63` calls `store.connectDevTools()` when `window.__REDUX_DEVTOOLS_EXTENSION__` exists (unless `devToolsOptions.disable`). A shim installed at document_start receives `connect(options)` → `init(initialState)`, and our `subscribe` callback can send `{type:'DISPATCH', payload:{type:'JUMP_TO_STATE'}, state: json}` → `_setState` (time travel, RESET, ROLLBACK, COMMIT; `store.ts:214-258`) and `{type:'ACTION', payload}` to dispatch. Note: v2 does **not** `send()` per normal dispatch → combine with the middleware for the log. Must chain to a real Redux extension if present.
`store-v1` (`packages/store-v1/src/store.ts`, also aurelia-store v1 semantics): connects at construction (`:89`, `:348-412`) and **calls `devTools.send(action,state)` on every dispatch** (`:406`), supports jump/reset; `store.state` is an RxJS Observable, `resetToState(state)` public, `registerAction(name, reducer)`. Redux shim = full timeline + time travel.

## 7. Other plugins (custom inspector tabs) — **Medium**
- i18n: `getByName(c,'I18N')`: `getLocale()`, `setLocale()`, `i18next` (resources, missing keys); EA channel `i18n:locale:changed`.
- validation: `IValidationController` per component container (`validation-html`): `results`, `errors`, `validate()`; rules via `IValidationRules`.
- dialog: `IDialogService.controllers` (`dialog/src/dialog-service.ts:53`) → open dialogs list, `controller.settings`.
- fetch-client: interceptors could be patched for a network-ish timeline (low value vs Network panel).

## 8. Performance / render profiling — **Medium**
- No `performance.mark` in Aurelia sources. Build it: activate/deactivate wrappers (§3) with `performance.now()`; binding update counters (§4); optionally `performance.mark/measure` so marks show in the Chrome Performance panel for free.
- Task queue: `runtime/src/queue.ts` (`queueTask`, `tasksSettled`) to measure flush duration: internals mangled, only exported functions (unreachable from page without imports). Low.
- Overhead must be gated by a "recording" flag; patches stay installed but no-op.

## 9. Highlight on hover / pick — **High**
- Element CEs: `controller.host.getBoundingClientRect()`.
- Containerless / synthetic views: `controller.nodes` (INodeSequence: `firstChild`, `lastChild`, `childNodes`) or `controller.location` comment → `Range.setStartBefore(first)/setEndAfter(last).getBoundingClientRect()` / `getClientRects()`.
- Draw with a fixed-position overlay element in a closed shadow root (no page CSS mutation; today's picker toggles a class on page elements).
- Reveal in Elements: `inspect(node)` via `inspectedWindow.eval`.

## 10. Open component in editor — **Medium (Sources) / Low (editor)**
- No source-file metadata at runtime (plugin-conventions/vite-plugin inject none). `definition.Type` is the class.
- "Open in Sources": `inspectedWindow.eval('inspect(window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentType(id))')` jumps to the class definition (source-mapped). High feasibility, zero app changes.
- Real editor: needs a dev-server endpoint (e.g. Vite `launch-editor` middleware) + file path from source maps; out of scope for the hook.

## 11. Custom plugin API — **High**
- Already exists page-side: `aurelia-devtools-panel-data|panel-remove|panel-clear` window CustomEvents + `aurelia-devtools-ready` (`install.ts:2367-2500`). Extend with: timeline layers (`aurelia-devtools-timeline-event`), custom inspector state sections, and an `AppTask`-based package (`@aurelia/devtools-api`-style) that apps register to emit structured events and expose stores. Natural Aurelia integration point: `AppTask.creating(IContainer, c => ...)` registered in the app.

## 12. Summary of current-hook defects to fix first
1. Late injection (eval on DevTools open) → add MAIN-world document_start pre-hook.
2. Router tap dead (`hooks.Aurelia` never set, wrong DI key).
3. DI introspection uses `_resolvers` → empty in prod.
4. Property watchers never attach (bogus observer-locator keys).
5. ListenerBinding patch looks for globals that don't exist; addEventListener wrap misses bound listeners; `_scope` check mangled.
6. Tree misses containerless, template controllers, shadow DOM; full-document scan each time.
7. `[au-started]` attribute selectors never match in v2 (event only).
8. `getCustomElementInfo` loop condition `element !== document.body` walks up from any node and never inspects `body` itself; CA detection regex too loose.
