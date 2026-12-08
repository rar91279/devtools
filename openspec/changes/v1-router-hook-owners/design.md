# Design

## Context

HEAD `f4d8913` (names binding, lines not).

- `profiler.ts` `wrapV1` (:271-294) wraps `CompositionEngine.ensureViewModel` while profiling and calls `patches.wrapHooks(context.viewModel, hookAround, V1_HOOKS)` on the result. `hookAround` (:179-180) runs `profiler.run(kind, key, self?.$controller ?? v1Controllers.get(self), ...)`; `v1Controllers` is filled in `v1Start` at `bind` (:185). `profiler.run(kind, label, controller, orig, self, args, name?)` (:471) accepts a name.
- `leaks.ts` `add` (:128-134) attributes an item to `stack[stack.length - 1]` (`{ componentId, hook }`); on Aurelia 1 only `v1Around` (:182-190) pushes, for `bind`, `attached`, `detached`, `unbind` of `Controller.prototype`. Items hold `componentId` strings; tracked records hold `WeakRef`s.
- `vm-hooks.ts` `V1_ROUTER_HOOKS = ['canActivate', 'activate', 'canDeactivate', 'deactivate']`.
- aurelia-templating `CompositionEngine.ensureViewModel(context)` sets `context.viewModel` and `context.viewModelResource` (an `HtmlBehaviorResource` with `elementName` when the class is a custom element); it may return a promise.

## Decisions

**D1 Shared wrap.** `wrapV1RouteViewModels(patches, root, onViewModel)` in `v1.ts`: finds the engine through `v1Instance(root.container, …)` as today, wraps `ensureViewModel` with `patches.wrap`, and calls `onViewModel(context.viewModel, nameOf(context))` after the original resolves (sync or promise). `nameOf` = `viewModelResource.metadata?.elementName ?? viewModelResource?.elementName`, else the constructor name in kebab case (`UserDetail` → `user-detail`, ASK USER default), else `''`. Our code runs in `try`; the page's result and errors pass through unchanged.

**D2 Profiler.** `wrapV1` uses D1; `onViewModel` wraps the view-model's `V1_HOOKS` as now and remembers `pendingNames: WeakMap<viewModel, string>`. `hookAround` with no controller passes that name to `profiler.run` and pushes the span into `pendingSpans: WeakMap<viewModel, Span[]>`; `v1Start` at `bind` sets `componentId` on each pending span of its view-model and deletes the entry. Both maps exist only while recording and are dropped by `reset`.

**D3 Leak check.** While armed, `install` calls D1; `onViewModel` wraps the view-model's `V1_ROUTER_HOOKS` with `routeHookAround`, which pushes `{ componentId: '', viewModel, hook: key }` while the hook runs (the stack entry is popped in `finally`, so the view-model is held only during the call). `add` with an empty `componentId` puts the item into `pending: WeakMap<viewModel, Item[]>` instead of `items`; `v1Around` at `bind` moves that view-model's pending items into `items` with the controller's id. A view-model that never binds is collected with its pending items. No `Set`, `Map` or array holds a view-model.

## ASK USER (recorded default)

- A row before the controller exists is named from the element name, else the kebab-case class name. Default: yes.

## Measurement

Perf-sensitive (v1 wraps on the profiling path). Task 1.1 measures on the start commit and task 4.1 on the last commit: v1 fixture, panel open, Profiler recording, 500 counter clicks, page `performance.now`, median of 7, two runs (`qa-rc1.md` method). Must stay within run noise.

## Risks

- A strong reference to a view-model in the leak check would make the check report itself; D3's maps are weak and a unit test asserts the map type and that `items` gains nothing until `bind`.
- `ensureViewModel` returning a rejected promise: D1 does not call back and rethrows nothing of its own.
