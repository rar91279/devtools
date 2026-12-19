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
| `Aurelia.hydrate()` | `aurelia.ts:108-117` (rc.0+): `new AppRoot({ host, component, ssrScope })` then `activate()`, no `start()` | Sets **no** `$aurelia` and fires **no** `au-started`; `aurelia.root` throws. The root CE controller is on `host.$au` with `parent` null and keeps the manifest as its public `ssrScope` (`controller.ts:261-263`). `getAppRecords` takes such roots when no app started. |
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
- Verified 2026-12-04 on the production fixture build (rc.2, `e2e/tests/plugins.spec.ts`): `I18N`, `IDialogService` and `IValidator` keep their friendly names; `getLocale`, `setLocale`, `i18next`, `controllers`, `settings`, `results`, `objects` (a Map), `addObject` and `validate` keep their names. `IDialogService` is an alias of the `DialogService` singleton, and `IValidationController` is registered with `registerFactory`, so it is not in the resolver map.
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
- Round 6 (`open-in-editor`) does it without a dev server: the page returns `Function.prototype.toString` text, the debug host finds it in `inspectedWindow.getResources()` scripts (`type: 'script'`, verified in real DevTools on both fixtures) and maps it through the script's source map. Spike 2026-12-04: `window.open('vscode://…')` from the panel page returns a window and keeps the panel alive in headless Chrome (OS prompt not observable headless); the JetBrains built-in server answered `/api/about` on 63342 on the dev machine (no file was opened).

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

## 13. Spike results (Angular features)

Spike for the PO's open feasibility questions on A2 `performance-track`, A3 `update-highlighting` and A5 `reactivity-graph` (`docs/team/angular-devtools-analysis.md`). Sources: `tmp/aurelia` (rc.2). Empirical runs: throwaway Playwright scripts (not committed) against the e2e fixture in Chromium 151.0.7922.34.

### 13.0 The fixture's "production" build is not mangled
`bun run build` in `e2e/fixtures/aurelia-app` (plain `vite build`) bundles Aurelia's **`index.dev.mjs`**. `@aurelia/vite-plugin` turns on dev imports when `useDev` is unset and `config.mode !== 'production'`. Its `config()` hook reads the user config, where `mode` is unset unless passed, so dev imports are on even for `vite build`. The result: a 391 kB bundle with `_controller`, `_subs` and `_resolvers` readable, and Aurelia class names renamed by esbuild (`Controller` → `Mt`).
`vite build --mode production` gives the real mangled bundle (313 kB, zero `_controller`/`_subs`). **All results below were checked on both builds.** Any e2e test that claims to cover "prod" must build with `--mode production` or set `aurelia({ useDev: false })` on the fixture. Today none does.
Both builds rename Aurelia's classes (`ContentBinding` → `Zs`/`sn`, `PropertyBinding` → `ne`/`Yt`, `SetterObserver` → `Hc`/`Xc`, `ComputedObserver` → `yo`/`To`). So `constructor.name` matching (§0.1) fails in any app bundle. Identify classes by shape or by a known instance, never by name.

### 13.1 A3 `update-highlighting`: **go, with scope corrections**
Mechanism:
- Patch `updateTarget` on the prototypes that own it. Reach them from instances in `controller.bindings`: walk `Object.getPrototypeOf(b)` until `hasOwnProperty('updateTarget')`. On the fixture this finds three prototypes: **`ContentBinding`** (`runtime-html/src/binding/content-binding.ts:86`), `PropertyBinding` (`property-binding.ts:84`) and `InterpolationBinding` (`interpolation-binding.ts:101`). `AttributeBinding.updateTarget` (`attribute-binding.ts:106`) appears once an app uses `attr.bind`/`.class`/`.style`. **Text interpolation `${x}` is a `ContentBinding`** (`renderer.ts:504,605`), not an `InterpolationBinding`. The analysis doc's list of two misses the most common case. `ListenerBinding` has no `updateTarget`. Two-way `fromView` writes go through `updateSource` and are not counted, which is the intent.
- Binding → controller: the binding's `_controller` is **mangled** (field `P` in the prod bundle) and is not in the namecache. A WeakMap filled during the tree walk misses bindings created later (repeat items, `if`, route changes): "add user" gave 8 unowned updates. Verified fallback that works in both builds: `Object.values(binding).find(v => v?.constructor === rootController.constructor)`, cached in the WeakMap on first hit.
- Tree walk: `controller.children` does **not** contain template-controller views. Repeat/if views come from the TC view-model (`vm.views`, `vm.view`). The existing tree code handles this. A3 must reuse it, not walk `children` only.
- Initial binds also call `updateTarget` (controller `state` 1 = activating). Count only when `owner.state === 2` (activated). Measured: adding a user gives only state-1 calls, and clicking `+` gives one state-2 call on `counter`.
- Result: clicking `counter +` counts `counter` ×1 and nothing on `app`, which meets the acceptance hint. `value.bind` on a child bindable is a `PropertyBinding` owned by the **parent**, so a parent→child prop change flashes the parent, not the child. Note this in the UX.
- Overhead (20k direct `updateTarget` calls, mangled build): unpatched 6.1 ms, patched with flag off 6.3 ms (noise), patched with flag on plus uncached owner lookup 11 ms (~0.25 µs per call). Negligible next to the DOM write. Coalesce boxes per rAF as planned.

### 13.2 A5 `reactivity-graph`: **go (list); graph later**
Every name used here survives the mangled build (verified):
- `binding.obs` is a public hidden prop (`rtDefineHiddenProp`, `runtime/src/connectable.ts:91`). `obs.o` is a `Map<observer, version>` (`o` is the literal source name, not mangled). `obs.b` is the owner.
- `InterpolationBinding` has no `obs`. Its readers are `binding.partBindings[i].obs` (public `partBindings`, `interpolation-binding.ts:43`).
- Observer → object/key: `SetterObserver` has `_obj`/`_key` → `o`/`k` (namecache). `ComputedObserver` has `o` (obj) but **no key field** (`computed-observer.ts:93-106`). Recover the key by reverse lookup in `obj.$observers` (the locator caches every observer there, `observer-locator.ts:106`). `$get.name` is `"get isAdmin"` in prod too.
- What a getter reads: `computedObserver.obs.o`. Fixture: `isAdmin` reads `UserCard.role`, and `initials` reads `UserCard.name`.
- Used by: `observer.subs.count` is public. The subscriber array is `SubscriberRecord._subs` (mangled). Find it as the first own `Array` value of `subs` (verified: `name` → [ComputedObserver(initials), ContentBinding]). Map subscribers back to bindings through the controller walk (§13.1) and to getters through `$observers`.
- `@watch`: `ComputedWatcher`/`ExpressionWatcher` are added via `controller.addBinding` (`controller.ts:1489,1501`) and are connectable, so they show up in `controller.bindings` with `obs`. Not in the fixture, checked in source only.
- Caveats: app classes that are not components are renamed by the app bundler (the `ScopedCounter` service is `Gr` in prod). Component classes kept their names on this fixture, but that is not guaranteed. Label foreign objects by the binding's AST path (`binding.ast`, e.g. `counter.count`) and show the class name only as a secondary hint. Repeat scopes show up as a renamed `BindingContext` (`au`/`fh`) with key `user`. Label these "repeat scope". There is no binding expression source text at runtime, so render it from `binding.ast` (existing Template section code).
- The unit test from the acceptance hints must use fakes shaped `{ obs: { o: Map } }`, observers `{ o, k, subs }`, and a computed `{ o, $get, obs }` keyed only through `$observers`.

### 13.3 A2 `performance-track`: **go; Chrome 128+ (measure) / 134+ (timeStamp)**
- `performance.measure(name, { start, end, detail: { devtools: { dataType: 'track-entry', track: 'Aurelia', trackGroup, color, tooltipText } } })` with numeric `start`/`end` (no marks needed). Verified in Chromium 151: the trace carries `blink.user_timing` begin/end events with the `detail` JSON, `getEntriesByType('measure')` sees the entry, and `clearMeasures(name)` empties it. The user-timing extensibility API shipped in Chrome 128. Older Chrome ignores `detail` and shows plain Timings entries, so it degrades gracefully. Angular's backend does the same (`ng-devtools-backend/src/lib/profiling/performance-track.ts`, mark+measure).
- `console.timeStamp(label, start, end, track, trackGroup, color)` (Chrome 134+) also works: a `devtools.timeline` `TimeStamp` event with track/trackGroup/color. It is cheaper (no timeline-buffer entry) but invisible to `getEntriesByType`, so the acceptance test could not observe it. **Recommendation: `performance.measure` with numeric times, then `clearMeasures(name)` straight away.**
- DevTools only draws custom tracks when the Performance panel's capture setting "Show custom tracks" is on. Say so in the setting's help text.
- No Aurelia-side blocker. Spans come from the existing activate/deactivate patch. The flag-off path stays one check.

### 13.4 A4 `property-watch-and-break`: Q1 answered by the e2e-devtools resume test
- A `debugger` statement in the built hook pauses the page in real DevTools on the `--mode production` fixture (`e2e/tests/property-watch-devtools.spec.ts`). `dist/build/hook.js` keeps the statement and has no source map, so nothing ignore-lists it.
- On the pause DevTools switches to Sources, so the Aurelia panel is hidden: `devtools.ts` turns streaming off and pushes queued in the page are dropped. `inspectedWindow.eval` calls made during the pause wait and answer after resume, so the poll in-flight guards keep one queued call per kind.
- After resume the panel catches up when it is shown again: the shell re-reads the selected component's values on show and flashes the changed rows. No error notice appears.

## 14. Spike results (message bus)

Spike for `message-bus-tab` (`docs/team/message-bus-analysis.md`). The PO checked the field names by grepping the bundle only. These results come from a throwaway Playwright probe (not committed) that bundles the real `src/hook/di.ts`, `tree.ts` and `binding-owners.ts` and runs them in Chromium against both fixture builds: `bun run build` (`dist/`, dev Aurelia dist, app-minified) and `bun run build:prod` (`dist-prod/`, mangled, §13.0). Results are identical on both unless noted. The fixture has no signals, `subscribeOnce` or message-class subscriptions today, so the probe added them at runtime: `ea.subscribe`/`subscribeOnce` from `page.evaluate`, a value converter registered through a static `$au`, and an `au.enhance()`d template with `${tick() & signal:'refresh'}`, `title="t ${msg & signal:'refresh'}"`, `${msg | probeLocale}` (`signals = ['locale']`) and `value.bind="msg & debounce:500:'flushit'"`.

### 14.1 M1 channels (`eventLookup`): **go**
- `getByName(root.controller.container, 'IEventAggregator')` returns the EA on first load (the fixture resolves it in `App`). Own keys are exactly `eventLookup, messageHandlers` in both builds. The class is renamed (`Lm`/`Tv`), so never match it by name.
- Subscriber functions are listed with `fn.name` (`handleCounterChanged`) or are anonymous (`() => {}`).
- `dispose()` leaves `eventLookup[channel] = []`: the dimmed "0 subscribers" row works as specified.

### 14.2 M2 message types (`messageHandlers`): **go**
- Each entry is a `Handler` with own keys `type, cb` (unmangled in prod) and a prototype method `handle`. `type.name` and `cb.name` read fine. With an app-bundled class the type name will be minified (§13.2); label it "class <name>" and do not promise readable names.

### 14.3 M3 `subscribeOnce`: **go as specified (count only)**
- The entry is Aurelia's wrapper (`(i,r)=>{s.dispose(),e(i,r)}`), anonymous. After one publish the channel drops 1 → 0 and stays as an empty array. No way to label it "once" except by matching the wrapper source text, which is brittle; do not.

### 14.4 M4 router channels: **go, reduced: no names, no source link**
- On load the fixture has `au:router:navigation-end` ×6 and `au:router:location-change` ×1. **Every router subscriber is `IRouterEvents`' wrapper closure** (`router-events.ts:56-66`: `i=>{e(i)}` in prod, `i=>{I(this._logger,...),e(i)}` in dev), so all show as `anonymous` and "Open in Sources" lands in the router, not in user code. The same holds for an app that subscribes through `IRouterEvents`. The "Framework" grouping by the `au:` prefix is right; the rows can only say "router (n)". The UX should not offer Open in Sources on them, or label the target as the router.
- **The leak heuristic needs a caveat.** Navigating home ↔ about/users/reports, `navigation-end` grew 6 → 7 → 8 → 9 on the first visit to each route and then stayed at 9 for every later round trip (route contexts are cached and keep their subscription). Growth on a first visit is normal; only growth on a repeated round trip suggests a leak. Say so in the help text and in any e2e that asserts counts.
- `i18n:locale:changed` is the only i18n EA channel (`i18n/src/utils.ts`); not in the fixture, source only. The `i18n:` prefix rule is correct.

### 14.5 M5 signals (`ISignaler.signals`): **go, with one timing note**
- **`ISignaler` is JIT-registered**: before the first `& signal`, signal-aware value converter or debounce/throttle with signals is bound, `getByName(..., 'ISignaler')` returns `undefined` (it is absent from the resolver map, §0.3). The tab must show "no signals" for that case, not an error. After the enhance it resolves on the root container (JIT lands in the root, `di.container.ts:390-393`), own key `signals`, `dispatchSignal` on the prototype.
- `signals[name]` is a `Set` of subscribers:
  - `& signal` on text `${}`: a `ContentBinding` (`sn`/`Zs`) with public `ast` (`$kind: 'BindingBehavior'`).
  - `& signal` inside an attribute interpolation: an `InterpolationPartBinding` (`en`/`Xs`) with public `ast` and public `owner` (the `InterpolationBinding`, which has `partBindings`).
  - Value converter with `signals`: the `ContentBinding` itself, `ast.$kind: 'ValueConverter'`.
  - debounce/throttle `signals`: a plain `{ handleChange }` object (constructor `Object`, no `ast`), as the analysis says. It has no owner; label it "debounce/throttle flush" and show no component.
- Owner mapping: `createBindingOwners().ownerOf(b.owner ?? b, rootCtor)` resolved every binding to its custom element in both builds, including bindings outside the indexed tree (the enhanced root), through the constructor-match fallback on the mangled `_controller` (`P` in prod). Then `componentOf()` gives the component. Reuse it as is; for a part binding look up `owner` first. Not covered: a signal binding inside a repeat/`if` view of a routed component in the real tree (the fixture has none); the A3 tests cover that path for other bindings.
- `dispatchSignal('refresh')` works, but the DOM changes **asynchronously**: `ContentBinding.handleChange` queues a task (`content-binding.ts:102-110`), so text was unchanged synchronously and updated after one task. The panel e2e for Dispatch must wait for the text (`expect.poll`/`toHaveText`), not read it right after the eval.

### 14.6 Not verified here
- "Open in Sources" (`inspect(fn)`) needs a real DevTools eval context; it belongs in the CDP-driven e2e (`e2e/tests/store-devtools.spec.ts` pattern).
- Child-container EAs and Aurelia 1 (`M10`) were not probed.

### 14.7 Fixture additions this needs
The analysis' list is enough, plus: register the signal-aware value converter as a normal resource (no `$au` trick needed in app code), and put one `& signal` binding inside a component that lives in the routed tree so the owner link points at a real component, not at the root.

## 15. Spike results (deferred round 3)

Checked against the fixtures' installed builds (`@aurelia/router` 2.0.0-rc.2 dist, `aurelia-router` es2015 dist).

### 15.1 Test a path without navigating: **go**
- Aurelia 2: `router.routeTree.root.context.routeConfigContext.recognize(path)` (`RouteConfigContext.recognize`, `router/dist/esm/index.dev.mjs` ~5621). It reads the `RouteRecognizer` and its cache only: no `load`, no hooks, no history entry. It returns one `$RecognizedRoute` per level; `[0].route.endpoint.route.path` is the configured path, `.handler` is the `RouteConfig` (`redirectTo`, `fallback` on the context's `config`), `.route.params` the params plus `$$residue`. An unknown path does not return `null`: it lands on the router's own `/*$$residue` route, so the hook treats that endpoint as no match and strips `/*$$residue` from a parent route whose rest is left for a child router. Older builds had `recognize` on the `RouteContext` itself; the hook falls back to it.
- Aurelia 1: `aurelia-router` has no public recognize. `_createNavigationInstruction` (~838) uses `router._recognizer.recognize(path)`, then `router._childRecognizer.recognize(path)` (routes registered as `<route>/*childRoute`). Both return `[{ handler: config, params }]` or `undefined`; `config.redirect` is the redirect. These underscore names are aurelia-router's own dist names, which app bundlers do not mangle. Child routers below the app router are not walked (the fixture has none).

### 15.2 Reload and record: **go**
- `inspectedWindow.reload({ injectedScript })` runs the script in every frame before the page's scripts; the script guards on `window === window.top`. It carries the pre-hook too: whichever of the injected copy and the content-script pre-hook runs second returns at once (`__AURELIA_DEVTOOLS_GLOBAL_HOOK__` exists), so app capture and the Redux shim keep working either way.
- Aurelia 2 sets `node.$au ??= ref` when it creates a controller (`refs.set`, `runtime-html` ~878) and `host.$aurelia` in `Aurelia.start()` (~6921), both before the root's first `activate`. Temporary accessors on `Node.prototype` for those two names find the first custom-element controller in time to patch `Controller.prototype.activate` and the root event aggregator's `publish`; `@aurelia/router` starts in `AppTask.activated`, so its first navigation is caught too.
- Real-DevTools check: Ctrl+Shift+E pressed inside the Aurelia panel reaches the panel and DevTools stays on it, so the shortcut is used.

## 16. Spike results (iframe-apps)

Real DevTools over CDP (headless Chrome, `e2e/fixtures/aurelia-app/public/frames.html`: no app at the top, `/` same-origin and `http://localhost:4174/` cross-origin in iframes).

- `chrome.devtools.inspectedWindow.getResources()` lists one `document` resource per frame, iframes first, with the URL the document loaded with.
- `inspectedWindow.eval(expr, { frameURL })` reaches the same-origin and the cross-origin iframe from the panel page. An unknown URL fails with `{ code: 'E_NOTFOUND', isError: true, description: 'Object not found: %s' }`. DevTools matches the frame's current URL, which follows pushState and hash changes, so the debug host takes `sender.url` from the frame's hook batches as the new URL.
- The pre-hook runs in every frame: an iframe's `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.apps` holds its Aurelia 2 apps; Aurelia 1 only sets `version` (no `apps` entry). The top frame of `frames.html` reports `apps: 0`.
- `$0` evaluated in the top frame also returns an element selected inside a same-origin iframe (its `ownerDocument` is the iframe's). A cross-origin iframe has its own `$0`; the top frame's is then empty. `inspect(node)` in an iframe selects the node in Elements.
- Aurelia 1 in an iframe (the v1 fixture on 4175 in `frames-v1.html`) needs nothing extra.

## 17. Spike results (openResource and source-map originals, round 7)

Run in real DevTools (Chrome for Testing via Playwright, headless) from the Aurelia panel page with `chrome.devtools.panels.openResource(url, line, column, cb)`:
- The callback always gets a status object. Success: `{ code: 'OK', description: 'OK', details: [] }`. Unknown URL: `{ code: 'E_NOTFOUND', isError: true, details: [url] }`. Treat a missing status (older Chrome) as success.
- Vite (4173): `http://localhost:4173/src/components/broken-widget.ts` opens the source-mapped original; the bundle `assets/index-*.js` also opens. `openResource` does no source-map translation of a bundle position.
- Webpack (4175): DevTools names originals with dot segments removed: the map's `webpack://aurelia1-e2e-fixture/./src/components/message-log.js` is `E_NOTFOUND`, `webpack://aurelia1-e2e-fixture/src/components/message-log.js` opens. `new URL(source, mapUrl).href` gives exactly that form, so the locator uses it for every source. The bundle is `/dist/app.js`.
- Windows paths and `file:` sources are never passed (they would need "Allow access to file URLs").

## 18. Spike results (com.chrome.devtools.json, round 7)

Real DevTools (Chrome for Testing via Playwright, headless), panel page fetching `http://localhost:4173/.well-known/appspecific/com.chrome.devtools.json` (v2 `vite preview` with the fixture's inline plugin) and `http://localhost:4175/...` (v1 Bun server):
- The extension page reads the file directly with `fetch`; `host_permissions` (`http://*/*`) lifts CORS, as for source maps. The hook fallback from the design is not needed.
- `location.origin` is evaluated through `evalIn`, so it is the selected frame's origin; only the top frame was checked, not a cross-origin iframe.
- `vite-plugin-devtools-json` only hooks the dev server; `vite preview` needs `configurePreviewServer`, which the fixture plugin adds.
