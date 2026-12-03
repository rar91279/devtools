# Design: state-store-tab

## Context

See proposal.md for why. Facts this design rests on (read in `tmp/aurelia/packages/state/src`, v2.0.0-rc.2, the version the fixture uses):

- `StateDefaultConfiguration` registers `IStoreRegistry` as a singleton and, in `AppTask.creating`, creates each `Store`, calls `registry.registerStore(name, store)` and then `store.connectDevTools()` only if `container.has(IDevToolsExtension, true)` (`configuration.ts:63`).
- `container.has` checks the resolver map only (`kernel/src/di.container.ts:369`). `IDevToolsExtension` is a JIT interface that nothing resolves before that line (`lazy()` resolves on call), so in a plain app the store **never connects** to the Redux channel, shim or not. Time travel therefore cannot rely on the app's own connection.
- `Store.connectDevTools(options)` is public. It calls `extension.connect(options)`, then `init(initialState)`, then `subscribe(listener)`. The listener handles `DISPATCH` with `JUMP_TO_STATE` (`_setState(JSON.parse(message.state))`) and `RESET` (`init(initial)` then `_setState(initial)`). `_setState` runs no middleware.
- `registerMiddleware(fn, 'after')` is public. An `'after'` middleware receives `(resultingState, action)`; returning `undefined` passes the state through, and thrown errors are caught and logged by the store. It is not called when a `'before'` middleware returns `false`.
- `StoreRegistry.storesByName` is a `Map<string, Store>`. `Store`, `StoreRegistry` keep their class names in production (`keep_classnames`).
- `getState()` returns a Proxy in dev builds only. `JSON.stringify` reads through it.

Contracts used: architecture §4 (`StoreInfo`, `StoreActionRecord`, `StoreSnapshot`, `HookEvent`, `HookBatchMessage`), §4.1 (store methods, roadmap feature 8; eval rules: `JSON.stringify` arguments, `{ error }` results), §3.5 (shim records `pre.redux.connections`), §5 (stream, `setStreaming`, tab/frame filter), §7 (v1 returns `status: 'none'`).

## Goals / Non-Goals

**Goals:**
- Log, state tree and time travel for `@aurelia/state` on production builds, independent of whether the app connected to Redux DevTools.
- No change to app behaviour while DevTools is closed. No impact on a real Redux DevTools extension.

**Non-Goals:**
- Telling "connection disabled by `devToolsOptions.disable`" apart from "no store" (UX open question 1): the hook connects on its own, so the variant is dropped.
- Showing app-made connections or store-v1 connections in the UI.
- Recording actions dispatched before the hook was installed (only the `@attached` summary row).

## Decisions

### D1. Log through an `'after'` middleware, time travel through an own connection

The hook does two things per store, once (a `WeakSet` of attached stores):

1. `store.registerMiddleware(record, 'after')`. `record(state, action)` clones `state` (`JSON.parse(JSON.stringify(state))`, falling back to `sanitizeForTransport` on cycles), appends `{ store, index: ++n, t: Date.now(), action: clone(action), state }` to the store's ring and emits `store-action`. It returns `undefined`, so the store state is untouched, and wraps everything in `try`.
2. Only when `pre?.redux` exists and `window.__REDUX_DEVTOOLS_EXTENSION__ === pre.redux.shim` (D2): `store.connectDevTools({ name: 'au-devtools:' + storeName, __auDevtoolsOwn: true })`. The shim records this connection like any other but never forwards it. Right after the call returns (it is synchronous), the hook takes the last record in `pre.redux.connections` with `name === 'au-devtools:' + storeName` and keeps that reference, so the 200-record cap cannot drop it from under the hook. Records keep only `name`, so the name is the match key; `au-devtools:` names are reserved for the hook. That record's `initialState` gives `@init` and its `listeners[0]` is the store's own message handler. `storeJumpTo` calls that listener with `{ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: JSON.stringify(record.state) }`; `storeReset` with `{ type: 'DISPATCH', payload: { type: 'RESET' }, state: '' }`.

Alternatives: patching `dispatch` on the instance (works, but a second code path for async handlers that the middleware already covers); `store.subscribe` (sees jumps too, but not the action); reusing the app's own connection (usually does not exist, see Context, and name matching on user-set `devToolsOptions.name` is fragile). The own connection costs one extra `connect` and is the only path that works on every app.

`_setState` runs no middleware, so jumps and resets never add log rows, also when a real Redux extension jumps through the app's connection. In that last case the hook cannot see the jump: `currentIndex` stays unchanged (stale) and the snapshot's top-level `state` (`getState()`) is authoritative.

### D2. Shim support needed from `page-prehook`

Both needs are specified in `main-world-early-hook` (design D8, page-prehook requirement "Own Redux connections and shim reference"), so this change touches no `src/prehook/` code: `connect(options)` with `options.__auDevtoolsOwn === true` is recorded (`name`, `initialState`, `listeners`) but never reaches the real extension, and `pre.redux.shim` is the shim object, which the guard compares against `window.__REDUX_DEVTOOLS_EXTENSION__`. Task 2.1 only checks that both landed.

The hook calls `connectDevTools` **only** behind the guard in D1 step 2. Without the pre-hook (tab opened before the extension loaded, sandboxed frame, opted-out page after teardown) a real Redux DevTools extension may still own `window.__REDUX_DEVTOOLS_EXTENSION__`. `Store.connectDevTools()` (`store.ts:202-214`) would then resolve the real extension, not throw, and create an `au-devtools:<store>` instance in the user's Redux DevTools, with no `pre.redux.connections` record to drive jump/reset. So when the guard fails the hook never calls `connectDevTools`, sets `timeTravel = false`, and row 0 is `@attached` holding `getState()` at attach time instead of `@init`. The same fallback applies when the guarded call throws or yields no recorded connection (the store already cached `IDevToolsExtension` as `null`).

### D3. Discovery

App roots come only from `getAppRecords()` (main-world-early-hook D4, `src/hook/apps.ts`, page-prehook requirement "Full hook attaches to the pre-hook object"); the hook does not repeat the `pre.apps` / `$aurelia` fallback and does not use `getApps()` (JSON summaries only). Version 1 records are skipped; when no version 2 record remains, `getStoreSnapshot` returns `status: 'none'`. For each `version === 2` record it takes `record.container`, then `di.getByName(container, 'IStoreRegistry')`, then the first own-property `Map` of the registry whose values all have the public `registerMiddleware`, `getState` and `dispatch` methods (not `constructor.name`, which an app bundler may mangle); its keys are the store names. Fallback when no such `Map`: `registry.getStore('default')` in `try`. Attachment happens lazily on the first `getStoreSnapshot` call after the hook is installed, and again on each call for stores of apps started later. No `_`-prefixed member is read (drift checklist §10).

### D4. `@init` and `@attached`

With an own connection (`timeTravel: true`), `actions[0]` is `{ index: 0, action: { type: '@init' }, state: <init state> }` (UX question 3: it is `actions[0]`, no separate field). When the store's current state serialises differently from the init state at attach time, record 1 is `{ action: { type: '@attached' } }` with the current state and `currentIndex = 1`. Without one (`timeTravel: false`, D2), `actions[0]` is `{ index: 0, action: { type: '@attached' }, state: getState() }`, `currentIndex = 0`, and there is no `@init` row. Indices are per store, monotonic, and are the `#` the UI shows (UX question 4: yes, `storeJumpTo(name, index)` takes the displayed index).

### D5. Size limits (UX question 2)

The ring per store holds `bufferSize` records, dropping the oldest after row 0. `bufferSize` is the Timeline setting: `install.ts` passes `store.ts` a getter that reads the timeline module's current config (`timeline.get(Infinity).config.bufferSize`, clamped 50-5000 by `configureTimeline`; `configure()` with no argument would resolve the app version and scan the DOM on every dispatch). When `configureTimeline` was never called the getter yields 500. It is read on each push, so a later Timeline change applies to the next record. Each state is stringified once per record; that one string feeds both the clone (`JSON.parse`) and the 64 KB size check. Records keep their full state in page memory. The `store-action` push omits `state` (sets `stateOmitted: true`) when `JSON.stringify(state).length > 65536`, so one event stays far below the 256 KB batch budget; the UI pulls it with `getStoreState`. `getStoreSnapshot` returns full states only for `@init`, the current record and the last 50 records; others come with `stateOmitted: true`. A dropped index answers `{ error: 'not-kept' }`, which the UI shows as "State not kept".

### D6. Types (`src/shared/types.ts`, block `// state-store-tab`)

```ts
export interface StoreActionRecord { store: string; index: number; t: number; action: unknown; state?: unknown; stateOmitted?: true }  // state now optional
export interface StoreSnapshot {
  status: 'ok' | 'none'; stores: StoreInfo[]; state: unknown; actions: StoreActionRecord[];
  store?: string;           // name of the store this snapshot describes
  currentIndex: number;     // record the page holds now
  timeTravel: boolean;      // false when the own connection failed
}
export type StoreCommandResult = { ok: true } | { error: string };
// AureliaHooks (optional members):
//   getStoreSnapshot(name?: string): StoreSnapshot | { error: string }
//   getStoreState(name: string, index: number): unknown | { error: string }
//   storeJumpTo(name: string, index: number): StoreCommandResult
//   storeReset(name: string): StoreCommandResult
```

These shapes are the architecture §4 store block and the §4.1 feature 8 row (optional `state` with `stateOmitted`, `store`/`currentIndex`/`timeTravel` on the snapshot, `StoreCommandResult`, `getStoreState`, and `{ error }` results for every method). The Architect keeps the doc in step with this block; task 1.2 checks it before the types are written.

### D7. UI

`src/panel/tabs/store-tab.{ts,html}` follows `docs/team/ux/state-store-tab.md`. Reuse only: `split-pane`, `state-notice`, the shell live region, the inspector section markup, `property-list` (`editable=false`, `copyable=true`). The log is a plain `repeat.for` listbox with roving tabindex. New pure helpers in `src/sidebar/store-format.ts`: `toProperties(json, path)` builds `Property[]` with nested `expandedValue.properties` and no `debugId`, so `property-list.toggleExpand` never calls the host (checked in `property-list.ts:107-123`); `actionLabel(action)`. Expanded paths live in a `Set<string>` on the tab and are applied when building properties. The tab reads the app version from the shell (`getApps`) to choose the v1 notice.

Host access: four `SidebarDebugHost` wrappers using `inspectedWindow.eval` with `JSON.stringify` args and a 2 s timeout; `store-action` events are routed from `onRuntimeMessage` (tab and frame filter already there) to the tab when its store matches. After a jump or reset the tab re-reads `getStoreSnapshot` instead of guessing.

### D8. Fixture

`e2e/fixtures/aurelia-app` adds `@aurelia/state@2.0.0-rc.2`, a `src/store.ts` with initial state `{ count: 0, items: [] }` and one handler for `increment` and `addItem`, registered with `StateDefaultConfiguration.init(...)`. `app.html` gets a `<store-panel>` element (registered only with the store) holding `<p class="store-count">${count & state}</p>`, `<ul class="store-items">` over `items & state`, and buttons `.store-increment-btn` / `.store-add-btn` that dispatch the two actions. E2E reads these selectors. A `?nostore` query flag skips the state registration (and hides the store markup) for the empty-state tests, following the query-flag pattern `main-world-early-hook` adds for `?hideProp`.

## Risks / Trade-offs

- [App middleware registered after ours changes the state] → the recorded state can differ from the final one. Rare; the snapshot's top-level `state` is always `getState()`. Upgrade to `store.subscribe` pairing if users report it.
- [Unserialisable state (class instances, Maps)] → `JUMP_TO_STATE` restores a JSON copy, the same as Redux DevTools does. The UI shows sanitizer placeholders. Documented in README.
- [Our connection appears to the store even when the app set `devToolsOptions.disable`] → the store only logs "DevTools sent a message" when we jump; no data leaves the page except through this extension. Accepted.
- [Shim flag and shim reference live in another change] → specified there (D2); task 2.1 checks both before group 3 starts.
- [Cloning every state on every dispatch] → only after DevTools opened; one `JSON.stringify` per action. One `JSON.stringify` per record, reused for clone and size check. A unit smoke test logs the time for 1,000 dispatches of a 10 KB state and asserts only a generous bound (under 2 s), so it does not flake on slow Windows machines.
- [`@aurelia/state` internals change in a later release] → only public API and `constructor.name` are used; the `IStoreRegistry` `Map` scan has a `getStore('default')` fallback.

## Migration Plan

Additive. No stored data, no settings migration. Rollback: remove the tab registration and the `store.ts` import in `install.ts`.

## Open Questions

- Should the Timeline also show store actions as a layer? Not required by the roadmap; the `store-action` event makes it a small follow-up.
