# Design: main-world-early-hook

## Context

See proposal.md (Why). Binding inputs: `docs/team/architecture.md` §3.1–3.3, §4, §5 and §8, `docs/team/aurelia-capabilities.md` §0 and §12, and `docs/team/ux/main-world-early-hook.md`.

Current state, observed in code:
- `manifest.json` has two ISOLATED content scripts (`build/contentscript.js`, `build/detector.js`) at `document_start`. Neither one sees `$au`, `$aurelia` or event `detail` objects.
- `detector.ts` sets `__AURELIA_DEVTOOLS_*` globals in the ISOLATED world and probes `[au-started]` after load. `devtools.ts` (eval at line ~211) and `contentscript.ts` `detectAureliaVersion` probe `[au-started]` as well. That attribute never exists in v2.
- `src/hook/index.ts` creates the global only when DevTools opens. `install.ts:78` sets `Aurelia: undefined`, which is never assigned, so `installRouterEventTap` (line ~1257) never finds an EA. DI reads `_resolvers` at lines 1766 and 1993 and `_resolver` at line 1787.
- The fixture `App` does not resolve `IEventAggregator`. The interface is JIT-registered on the root container only after the first resolve (capabilities §0.3 caveat), so the fixture must resolve it.
- `Container` (kernel `di.container.ts`) declares the field `_disposableResolvers = new Map()` as a class field. It is therefore an own property defined **before** `_resolvers` (assigned in the constructor), and both maps hold resolver values. The constructor always puts the `IContainer` key into `_resolvers`.

## Goals / Non-Goals

**Goals:**
- A pre-hook that stays within the architecture §3.1 budget, with a full hook that attaches to it.
- Remove every mangled-name read from `src/hook` that this change touches. Leave a single DI helper module.
- Give the existing sidebar the three new detection-reply fields and the UX states.

**Non-Goals:**
- Push streaming (`stream.ts`, `setStreaming`, the `HookBatchMessage` forwarding in `contentscript.ts` and the UI receive path). `controller-component-tree` builds it, because it is the first push consumer. The buffer is pull-only in this change, read through the detection reply and `getApps()`.
- Replaying `pre.buffer` into the timeline. Dropped (decision recorded in `app-timeline-tab` design D10): the buffer holds only `app-started`/`app-stopped`, which no timeline layer shows, and apps are already read from `pre.apps`.
- Store UI and `JUMP_TO_STATE` (`state-store-tab`). Only the shim's recording and chaining, the own-connection flag and the shim reference (D8) are built here.
- The multi-app switcher, the panel and the `state-notice` component (`aurelia-panel-shell`).
- Removing the unused `window.getAurelia*` helpers in `contentscript.ts` (architecture §2 says to leave them).

## Decisions

### D1. Separate Vite mode `prehook`, IIFE lib build
Copy the existing `hook` mode block: `lib.entry = src/prehook/prehook.ts`, `formats: ['iife']`, `fileName: () => 'prehook.js'`, `minify: true`. Then `package.json` `build` becomes `rimraf dist && vite build && vite build --mode hook && vite build --mode prehook`.
*Alternative:* add it as an entry of the main multi-entry build. Rejected: Rollup would move `devtools-optout` into a shared chunk loaded with `import`, and a MAIN-world content script cannot load that (architecture §2).

### D2. Pre-hook object shape and opt-out
`prehook.ts` imports `hasDevtoolsOptedOut`/`applyDevtoolsOptOutState` from `src/shared/devtools-optout.ts`, and the IIFE build inlines it. Flow:
1. If the opt-out check is true at `document_start`, stop.
2. If `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` exists, stop.
3. Create the hook object `{ __au_devtools_prehook__: 1, apps: [], buffer: [], dropped: 0, seq: 0, version: null, emit, redux: { connections: [], shim: null } }` (`shim` is set by D8).
4. Add capture listeners on `document` for `au-started`, `au-stopped` and `aurelia-composed`. Each handler first re-runs the opt-out check. If that returns true, call `teardown()`, which removes the listeners, restores the original `__REDUX_DEVTOOLS_EXTENSION__` descriptor and deletes the global.
5. Run the opt-out check once more at `DOMContentLoaded`, because meta tags and attributes do not exist at `document_start`.
6. On detection, set the three MAIN-world globals and `postMessage({ source: 'aurelia-devtools-prehook', type: 'detected', version }, '*')`.
7. After step 3, post `{ source: 'aurelia-devtools-prehook', type: 'ready' }` once. When step 1 stops or `teardown()` runs, post `{ ..., type: 'disabled' }` and never `detected` (used by D3).

`emit(kind, payload)` pushes `{ kind, seq: ++seq, t: Date.now(), payload }`. When the length exceeds 200 it calls `buffer.shift()` and `dropped++`. A `shift()` on 200 items is cheap and happens rarely, so no ring-index arithmetic is needed. `apps` entries are `{ aurelia: e.detail, host: e.target, startedAt, stopped?: true }`. Stopped apps stay in the list and are marked, so indices stay stable.

### D3. Detection flow: pre-hook message is the primary signal
`detector.ts` adds a `window` `message` listener that accepts `event.source === window && data.source === 'aurelia-devtools-prehook' && data.type === 'detected'` and calls the existing `setDetected(version)` (runtime message `aureliaDetected`, which `background.ts` turns into icon and popup). The existing `au-started`/`aurelia-composed` window listeners stay as the fallback for frames without the pre-hook. DOM events cross worlds, only `detail` does not. Any pre-hook message (`ready`, `detected`, `disabled`) sets `preHookSeen = true`, and the fallback listeners return early once it is set. Reason: the ISOLATED world cannot read the MAIN-world global opt-out flags, so on a `?optout=global` page the fallback would colour the icon (pre-existing bug, now owned here). `ready` arrives at `document_start`, long before any app can fire `au-started`, so the fallback cannot win that race on pre-hook pages. `setDetected` gets a `sent` guard so that one page sends at most one runtime message per version. The `[au-started]` probe is replaced by the existing `$au` deep scan, which is already there. `contentscript.ts` `detectAureliaVersion` and the `devtools.ts` eval drop their `[au-started]` term and keep `window.Aurelia` and the `$au` scan. The devtools eval also checks `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.version` first.
*Alternative:* the pre-hook calls `chrome.runtime.sendMessage` itself. Rejected: MAIN-world scripts have no `chrome.runtime`.

### D4. Full hook attaches to the pre-hook (architecture §3.2)
`index.ts`: `const pre = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__`. If `pre?.__au_devtools_installed__`, return. Otherwise call `install(lookup, pre)` and `Object.assign(pre ?? {}, hooks, { __au_devtools_installed__: true })`. In `install.ts`, `hooks.Aurelia` is removed and `getApps()` is added.

App roots come from one page-side accessor, `getAppRecords(w, pre): AppRecord[]` in the new `src/hook/apps.ts` (`AppRecord = { aurelia, container, host: Element | null, version: 1 | 2 }`, not JSON):
- v2: the non-stopped `pre.apps` entries (`container = aurelia.container`). If there are none, the existing `$aurelia` DOM scan (`container = el.$aurelia.container`).
- v1: elements whose `aurelia` property is the v1 Aurelia instance (the property `findComposingView` already reads), with `container = aurelia.container`. If none is found and `pre.version === 1`, one record `{ aurelia: null, container: null, host: null, version: 1 }`.

`getApps()` maps the records to `AppSummary` `{ version, host: host?.tagName.toLowerCase() ?? '', startedAt }` (`startedAt` is 0 for scanned apps). `installRouterEventTap` loops over the v2 records and uses `di.getByName(record.container, 'IEventAggregator')`. Later changes (`controller-component-tree`, `app-timeline-tab`, `router-tab`, `state-store-tab`) take `container` and `aurelia.root.controller` from `getAppRecords()` and never re-implement the fallback. The 10×300ms retry stays for the no-pre-hook path.

### D5. `src/hook/di.ts` (architecture §3.3)
- `resolverMap(c)`: return the first own `Map` value of `c` whose values contain a resolver (`$isResolver`) **and** whose keys contain a key with `friendlyName === 'IContainer'`. Without the second condition, a non-empty `_disposableResolvers` map (defined earlier) would be chosen (see Context).
- `getByName(c, name)`: walk `x = c; x; x = x.parent`. For the first key `k` with `k.friendlyName === name || k.name === name`, return `x.get(k)`.
- `listRegistrations(c)`: return `[...resolverMap(c)].map(([key, resolver]) => ({ key, resolver }))`, or `[]`.
- `resolverInstance(r)`: return `r._state` (reserved name, never mangled).
- `protoOf(o, ctorName)`: walk the prototype chain and match `constructor.name`. It is exported for later changes and unit-tested here.

Call-site swaps in `install.ts`: `getRegistrationCount` uses `resolverMap(c)?.size ?? -1`. `getContainerOwnerName` drops the `_resolver.Type` branch, which is a v1-era guess, and keeps the `res` scan and `'Root'`. `extractAvailableServices` and `findProvidingContainer` use `listRegistrations`. `extractDependencies` (listed in architecture §3.3) has no `_resolvers`/`_resolver` read, so it needs no swap; the grep gate in task 3.3 covers it anyway. The enhanced DI result gains `unavailableReason?: 'build' | 'v1'`. It is `'build'` when `resolverMap(controller.container)` is undefined. Errors return `{ error }` through the existing try/catch.

### D6. Detection reply and sidebar state
`SidebarDebugHost.getDetectionState()` evaluates one expression that returns `{ state, version, hasPreHook: !!(h && h.__au_devtools_prehook__), earlyEvents: h ? { count: h.buffer.length, dropped: h.dropped } : { count: 0, dropped: 0 } }`. `count` is the number of held events and `dropped` is the number lost. `DetectionSnapshot` gains these fields. A new `SidebarDebugHost.reloadInspectedPage()` calls `chrome.devtools.inspectedWindow.reload()`, which keeps the chrome.* boundary.

`sidebar-app.ts` adds the getters `isNotFoundNoHook` (variant B), `isNotFound` (now variant A only, which requires `hasPreHook`), `showChecking` (`isChecking && checkingDelayElapsed`, set by a 300ms timeout in `attached`), `diUnavailableReason: 'none' | 'build' | 'v1' | null` and `earlyEventsNote: string | null`. The template wraps all notices in one `<div aria-live="polite">`. It moves `aria-live` off the checking notice and removes `role=alert` from the not-found and disabled notices if present. It reuses `.notice`, `.notice-title`, `.notice-error`, `.empty.small` and `.tool-btn`, with no new CSS. The early-events note goes on the existing Timeline section (UX 1.1). DI retry calls the existing DI fetch method and then focuses the DI section header button.

### D7. `src/shared/types.ts` additions (architecture §4)
Append a block commented `// main-world-early-hook`:
- `HookEventKind`, `HookEvent<T>`, verbatim from architecture §4. Only `'app-started' | 'app-stopped'` are emitted in this change, but the full union is added so later changes only extend payloads.
- `PreHook { __au_devtools_prehook__: 1; apps: PreHookApp[]; buffer: HookEvent[]; dropped: number; version: 1 | 2 | null; emit(kind: HookEventKind, payload: unknown): void; redux: { connections: ReduxConnectionRecord[]; shim: unknown } }` (`shim` is the object the D8 accessor returns, `null` until it is installed)
- `PreHookApp { aurelia: unknown; host: Element | null; startedAt: number; stopped?: boolean }` (page-side only, not JSON)
- `ReduxConnectionRecord { name: string | undefined; initialState?: unknown; listeners: Array<(message: unknown) => void>; real?: unknown }`
- `AppSummary { version: 1 | 2; host: string; startedAt: number }`, and `AureliaHooks.getApps?: () => AppSummary[]`. `AureliaHooks.Aurelia` is removed.
- `DetectionSnapshot` (in `sidebar-debug-host.ts`) gains `hasPreHook: boolean; earlyEvents: { count: number; dropped: number }`.
- `DIUnavailableReason = 'build' | 'v1'` on the enhanced DI result type.

`HookBatchMessage`, `RuntimeHookBatch` and `setStreaming` are **not** added here. `controller-component-tree` adds them with the stream (Non-Goals).

### D8. Redux shim (architecture §3.5)
The shim runs on every site. It must not break ordinary Redux apps, which call `window.__REDUX_DEVTOOLS_EXTENSION__ && window.__REDUX_DEVTOOLS_EXTENSION__()` as a store enhancer, and it must not keep per-dispatch data.

At `document_start`, read the existing descriptor of `window.__REDUX_DEVTOOLS_EXTENSION__` and capture an existing value as `real`. Define an accessor with `configurable: true`, so a later `defineProperty` (the real extension) and `teardown` both work. The getter returns the shim. The setter stores the late real extension in `real`.

The shim is `new Proxy(function (...a) { return real ? real(...a) : (next) => next; }, { get })`:
- Calling it forwards to `real`, or returns a pass-through enhancer when there is none.
- `get` returns our `connect` for `'connect'`. Any other key returns `real?.[key]`, bound to `real` when it is a function (`open`, `disconnect`, `notifyErrors`, ...), else `undefined`.

`connect(opts)` creates a `ReduxConnectionRecord` `{ name: opts?.name, initialState, listeners, real }`, calls `real?.connect(opts)` and returns a connection. `init(state)` sets `initialState` and forwards. `subscribe(fn)` adds `fn` to `listeners`, forwards, and returns an unsubscribe that removes `fn` and calls the real unsubscribe. `send`, `unsubscribe` and `error` only forward and retain nothing, so a site that dispatches forever keeps a constant-size record. `pre.redux.connections` is capped at 200 (oldest dropped). `teardown` restores the original descriptor, or deletes the property if there was none.

Two hooks for `state-store-tab`, which opens its own connection per store and must keep it away from the real extension:
- `pre.redux.shim` holds the shim proxy, so the full hook can test `window.__REDUX_DEVTOOLS_EXTENSION__ === pre.redux.shim` before connecting. If a real extension later replaces the accessor with `defineProperty`, the test fails and the store tab falls back to no time travel.
- `connect(opts)` with `opts?.__auDevtoolsOwn === true` still creates and records a `ReduxConnectionRecord` (`real` left unset) but does not call `real?.connect`, so none of its calls (`init`, `subscribe`, `send`, ...) reach the real extension. Every other connection forwards as above. Cost: one property check.

### D9. e2e fixture variants
`e2e/fixtures/aurelia-app/index.html` gets an inline classic `<script>` in `<head>`, before the module script. It reads `location.search` and handles `?optout=global` (sets `__AURELIA_DEVTOOLS_DISABLED__`), `?optout=meta` (appends the meta tag) and `?optout=attr` (sets `data-aurelia-devtools="off"`). `main.ts` sets `refs.hideProp = true` when `?hideProp` is present (`refs` is exported from `aurelia`), and with `?delayStart=<ms>` it awaits `new Promise(r => setTimeout(r, ms))` before `start()` (late-start detection). `App` gets `ea = resolve(IEventAggregator)` and `window.__fixtureEa = this.ea`, which is a test-only handle. The e2e helper gets `injectHook(page)` = `page.addScriptTag({ path: 'dist/build/hook.js' })` (architecture §8) and `getTabPopup(context, url)`. The latter evaluates `chrome.tabs.query({})` plus `chrome.action.getPopup({ tabId })` in the service worker. `tabs.query` returns the url field because the host permissions cover http.

### D10. Replaced unit tests
`tests/contentscript.spec.ts` "returns 2 for au-started attribute" becomes "returns 2 for window.Aurelia / $au", and `tests/detector.spec.ts:51` becomes the `$au` probe plus a pre-hook-message case. Following architecture §8, they are replaced, not deleted, so the count stays ≥ 244.

## Risks / Trade-offs

- [The pre-hook runs on every page and frame] → It is wrapped in one top-level try/catch, has no patches, no timers and no console output. Add an e2e test on a non-Aurelia page with zero console messages, and a size assertion of ≤ 4096 bytes on `dist/build/prehook.js`.
- [On opted-out pages the global exists until `DOMContentLoaded`] → This is documented in the README "Opting out" section. The e2e asserts its absence after load.
- [The `IContainer` key heuristic depends on kernel internals] → It is an observed constructor invariant (`_resolvers.set(IContainer, …)`). If it ever fails, `resolverMap` returns undefined and the UI shows "Not available for this build." It never shows wrong data.
- [JIT interfaces appear only after a resolve] → This is acceptable for EA, router and store at runtime. The fixture resolves EA explicitly.
- [The pre-hook posts a `ready` message on every page and frame] → One small plain object with a unique `source`, the pattern other DevTools extensions use. Page handlers that ignore unknown sources are unaffected. It is needed so the ISOLATED fallback honours MAIN-world opt-out (D3).
- [The callable Redux shim makes pages believe Redux DevTools is installed] → Without a real extension every call is a no-op (identity enhancer, forward-only `send`), so behaviour only differs in libraries skipping their "extension missing" warning.
- [Duplicate `aureliaDetected` messages from the pre-hook message and the fallback listener] → The `sent` guard in `setDetected` prevents them.
- [`refs.hideProp` hides `$aurelia`, so the no-pre-hook fallback cannot find apps] → This is accepted: without the pre-hook, hideProp apps stay undetected, which is variant B with a reload offer.
- [Chrome < 111 ignores `world`] → `minimum_chrome_version: "111"` blocks installation there.

## Migration Plan

There is no data migration. After the extension is updated, tabs that were already open have no pre-hook until they are reloaded. That is exactly UX variant B, which offers the reload. Rollback: remove the manifest entry. The full hook still works standalone through the fallback path (D4).

## Open Questions

- Does `enabled-v1.html` still need its reload hint? v1 detection now also comes from the pre-hook, so probably not, but no v1 fixture exists to verify it. The implementer keeps the hint unless they verify on a real v1 app. This does not change specs or tasks.
