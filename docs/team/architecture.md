# Target architecture: iteration 1

Owner: Architect. Status: binding for the seven changes in `roadmap.md`. Spec reviews check against §10.
Inputs: `roadmap.md` (PO decision), `aurelia-capabilities.md` (runtime facts), `design-constraints.md` (UI rules), current code.
Rule: lazy and incremental. Reuse the existing modules, add small sibling modules, do not rewrite `install.ts` or `sidebar-app`.

---

## 1. Principles

1. **Two worlds, two jobs.** Page code (MAIN world) reads Aurelia objects and produces plain JSON. Extension code (devtools page, panel, sidebar, content scripts, background) never sees live page objects.
2. **Pull for state, push for events.** Snapshots and commands go through `chrome.devtools.inspectedWindow.eval` as they do today. Only append-only streams (timeline rows, property changes, tree changes, navigation, store actions) are pushed.
3. **Zero cost when DevTools is closed.** The only code that always runs on every page is the pre-hook (small, listeners only). Prototype patches, watchers and streaming start only after the full hook is installed, which happens when DevTools opens.
4. **Mangling-safe access only** in hook code: public Controller API, namecache short names (`x._scope ?? x.s`), `Resolver._state`, `constructor.name`, DI lookup by interface `friendlyName`. No `_resolvers`, `_resolver`, `_scope`-only checks or new globals that Aurelia does not set.
5. **One chrome.* boundary per UI.** `sidebar-debug-host.ts` stays the only UI module that calls `chrome.*`. The panel uses the same class.
6. **The hook object is the contract.** Every capability the UI needs is a method on `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` with JSON-safe arguments and results, typed in `src/shared/types.ts`.

## 2. Module map

| Layer | Today | Target (new files marked +) | Notes |
|---|---|---|---|
| Pre-hook (MAIN, `document_start`, all frames) | none | + `src/prehook/prehook.ts` -> `build/prehook.js` | Own Vite mode `prehook` (IIFE lib build, like `hook`). Must not go through the main multi-entry build: Rollup would split `devtools-optout` into a shared chunk with `import`, which a content script cannot load. |
| Full hook (MAIN, injected on DevTools open) | `src/hook/index.ts`, `install.ts` (3.9k lines) | `index.ts` attaches to the pre-hook object. New logic goes in + `src/hook/di.ts`, + `tree.ts`, + `overlay.ts`, + `timeline.ts`, + `router.ts`, + `store.ts`, + `stream.ts`, imported by `install.ts` | Still `build/hook.js`, still evaluated by `devtools.ts`. `install.ts` only gets call-site swaps (for example `_resolvers` -> `di.ts`). |
| Plugin tab script (MAIN, evaluated on demand) | none | + `src/hook-plugins/index.ts` (`i18n.ts`, `validation.ts`, `timeline.ts`, `creations.ts`, `agent.ts`) -> `build/hook-plugins.js` | Own Vite mode `hook-plugins` (IIFE, 20,000-byte bar (user, 2026-12-20; was 16,000)). The debug host fetches it with `chrome.runtime.getURL` and evaluates it in the selected frame the first time the i18n or Validation tab calls the page, plugin Timeline rows go on or Record creations starts, and in the top frame when an agent reads the component tree, `forms` or `i18n`, uses `aurelia_timeline` or changes something with `aurelia_act`; it adds methods to the hook through `pluginKit()`. No manifest or `web_accessible_resources` entry. |
| Agent judgement script (MAIN, evaluated on demand) | none | + `src/hook-agents/index.ts` (`issues.ts`, `profile.ts`, `reactivity.ts`, `rest.ts`, …) -> `build/hook-agents.js` | Own Vite mode `hook-agents` (IIFE, 30,000-byte bar (user, 2026-12-24)). `src/hook/agent-tools.ts` keeps discovery, names, schemas, simple reads, who owns a recording and all masking; the answers that need the panel's rankings and reasons are here and import the same `src/shared/` modules as the panel. The first such call posts `agents-wanted`, the **devtools page** (not a panel, none may be open) evaluates the file in the top frame, and the script hands its functions to the hook with `provideAgents()`. A call waits at most 5 s, then answers an `error`; calls that wait together share one request, and a later call asks again. The hook masks what comes back and cuts texts at 500 characters. Package versions, which only an extension page can prove (`src/shared/version-proof.ts`), go to `provideVersions()` before the script, waiting at most 3 s, and again when more packages load or an app starts. |
| Content scripts (ISOLATED) | `detector.ts`, `contentscript.ts` | Same files. `contentscript.ts` gains one `message` listener that forwards hook batches. `detector.ts` drops `[au-started]` and listens to the pre-hook's `detected` message. | The `window.getAurelia*` helpers in `contentscript.ts` run in the isolated world and are unused by the UI. Leave them alone in this iteration. |
| Background (SW) | `background.ts` icon/popup | Unchanged | It is not a relay. Content-script messages reach devtools pages directly. |
| DevTools page | `devtools.ts`: sidebar + hook eval | + `panels.create('Aurelia', 'images/16.png', 'panel.html')`, keeps the panel handle, listens for `au-devtools:open-panel` and calls `panel.show()` (Chrome 140+) | Hook injection stays here (lazy). |
| UI shared | `src/sidebar/*` | Stays the shared UI folder (no rename). + `src/sidebar/tokens.css` (moved from `sidebar-app.css`), + `components/inspector-view.{ts,html}` (extracted), + `components/tree-view`, `split-pane`, `tab-bar`, `state-notice` | `SidebarDebugHost.attach(consumer)` gets a small consumer interface instead of the `SidebarApp` class. |
| Panel UI | none | + `panel.html` (repo root, copied like `sidebar.html`), + `src/panel/main.ts`, + `src/panel/panel-app.{ts,html,css}`, + `src/panel/tabs/{components,timeline,router,store}-tab.{ts,html}` | New Vite input `build/panel`. Registers the shared components from `src/sidebar/components`. |
| Sidebar UI | `sidebar-app` with tree, inspector, timeline | `sidebar-app` keeps toolbar, search dropdown and `<inspector-view>`, and gets an "Open in Aurelia panel" link. Tree and timeline blocks are removed from its template. | |
| Types | `src/shared/types.ts` | Additions in §4. No renames of existing types. | |

Manifest additions: the MAIN-world content script (§3.1). The manifest has no `web_accessible_resources` (round 37, audit 7, removal approved by the user): the devtools page, `panel.html`, `sidebar.html` and `sources.html` are opened by DevTools as extension pages and the page hook is fetched by the devtools page, so no web page needs to load an extension file. `"world": "MAIN"` in `content_scripts` needs Chrome 111+; `"minimum_chrome_version"` is `"151"` (round 74, user decision); `inspectedWindow.eval`, `getResources` and `Resource.getContent` stay in their callback form, because in Chromium 151 the Promise form of `eval` resolves the bare value and drops the `E_NOTFOUND` code (`e912b41e`).

## 3. Page side

### 3.1 Pre-hook (`build/prehook.js`)

```json
{ "matches": ["<all_urls>"], "js": ["build/prehook.js"], "run_at": "document_start", "all_frames": true, "world": "MAIN" }
```

It does exactly this, and nothing more:
- Creates `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_prehook__: 1, apps, buffer, emit, redux }` unless the hook already exists.
- Adds capture listeners on `document` for `au-started` and `au-stopped`. It stores `{ aurelia: event.detail, host: event.target, startedAt }` in `apps` and pushes a `HookEvent` into `buffer`. It also handles v1 `aurelia-composed` (sets `version: 1`, no app object).
- Owns the MAIN-world detection globals (`__AURELIA_DEVTOOLS_DETECTED_VERSION__`, `__AURELIA_DEVTOOLS_DETECTION_STATE__`). Today `detector.ts` sets them in the isolated world, where `devtools.ts`' eval never sees them. It posts `{ source: 'aurelia-devtools-prehook', type: 'detected', version }` through `window.postMessage`, which `detector.ts` turns into the existing `aureliaDetected` runtime message.
- Installs the Redux DevTools shim (§3.5).
- Buffer: a ring of 200 `HookEvent`s, oldest dropped. No DOM mutation, no timers.
- Records EventAggregator subscriptions from page start (§3.1.1). It is the pre-hook's only patch.
- Opt-out: the meta tag, `<html>` attribute and inline-script flags may not exist yet at `document_start`. The pre-hook therefore re-checks `applyDevtoolsOptOutState` at `DOMContentLoaded` and on every `au-started`. If the page opted out, it removes its listeners, restores any real `__REDUX_DEVTOOLS_EXTENSION__` and deletes the global, so the e2e "global absent" assertion holds after load.

Budget: ≤ 4 KB minified, < 0.5 ms at `document_start`, no work on pages without Aurelia beyond two idle listeners and one inert setter.

#### 3.1.1 Startup subscriptions

Problem: `subscribeOnce` wraps the user callback in a closure (`(m, e) => { sub.dispose(); callback(m, e) }`) in both `@aurelia/kernel` and `aurelia-event-aggregator`. The full hook is injected when DevTools opens, after the app has started, so a startup `subscribeOnce` (the fixture's `wizard:step`) could not be opened in Sources.

Decision: the pre-hook defines a setter for `eventLookup` on `Object.prototype` (`src/hook/subscribe-recorder.ts`). Both event aggregators assign `this.eventLookup = {}` in their constructor, before any subscribe, so the setter sees each one first. It defines the value as an ordinary own property (enumerable, writable, so the instance looks as before) and, only when the object has `subscribeOnce`, wraps its prototype's `subscribe` and `subscribeOnce` through `wrapOnce`. The wrappers store `{ callback, stack, once }` in `pre.subscriptions`, a `WeakMap` keyed by the function the aggregator keeps; the full hook's message log reuses that map and its own `wrapOnce` calls are no-ops.

Rejected: `au-started` (fires after the root component's constructor), DI or container hooks (classes are module-private and mangled), wrapping `Function.prototype` or `Object.defineProperty` (too broad).

Cost with DevTools closed: one accessor lookup per `eventLookup` assignment, one `new Error().stack` per subscribe, memory bounded by live subscriptions (WeakMap). The stack is parsed only when a row is read. On opt-out the setter is removed (an already wrapped prototype stays wrapped and only records).

Limits: an aggregator built with define semantics for class fields (`eventLookup = {}` compiled natively) bypasses the setter; subscriptions made before the extension loaded are still unknown. Those keep the "subscribeOnce (made before recording started)" row, whose tooltip asks for a page reload. The owning component of a subscription is not recorded; the subscribe site points at it.

### 3.2 Full hook (`build/hook.js`)

`index.ts` changes from "create the global" to "attach to it":

```ts
const pre = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;            // may be the pre-hook, or undefined (old Chrome, sandboxed frame)
const { hooks, debugValueLookup } = install(w.__AURELIA_DEVTOOLS_DEBUG_LOOKUP__, pre);
w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = Object.assign(pre ?? {}, hooks, { __au_devtools_installed__: __HOOK_BUILD__ }); // build stamp, see stale-hook-notice
```

- Roots come from `pre.apps` first. The `$aurelia` scan stays only as a fallback when there is no pre-hook, and for v1.
- `hooks.Aurelia` (dead today) is replaced by `getApps()`. `installRouterEventTap` uses `di.getByName(app.root.container, 'IEventAggregator')` until `app-timeline-tab` deletes it (its `EventAggregator.publish` patch records router channels; `router-tab` adds its own `subscribe` tap for `navigation` events).
- `bun run build` minifies the hook with esbuild without `keepNames` (round 31 `round-30-leftovers`), wrapped in one more IIFE so esbuild helpers stay out of the page's globals; the build then writes `let` for `const` in the four page scripts, at the places the parser gives (`letForConst` in `vite.config.mjs`, round 102 `hook-room-102`); `bun run start` keeps it readable; no source map ships (`hook-minify`).
- The `pre.buffer` contents are **not** replayed into the timeline (decision in `app-timeline-tab` design D10). The buffer holds only `app-started`/`app-stopped`, which no timeline layer shows, and apps are read from `pre.apps`. The buffer stays pull-only and feeds the sidebar's early-events note.

### 3.3 Mangling-safe helpers (`src/hook/di.ts`)

```ts
export function resolverMap(c: object): Map<unknown, unknown> | undefined;          // finds the Map whose values have $isResolver
export function getByName(c: object, friendlyName: string): unknown;               // walks c.parent, matches key.friendlyName or key.name
export function listRegistrations(c: object): Array<{ key: unknown; resolver: unknown }>;
export function resolverInstance(r: { _state?: unknown }): unknown;                // cached singleton via reserved _state
export function protoOf(instance: object, ctorName: string): object | undefined;   // walks the prototype chain by constructor.name
```

Every existing `_resolvers`/`_resolver` read in `install.ts` (`extractDependencies`, `getRegistrationCount`, `getContainerOwnerName`, `extractEnhancedDependencies`, `extractAvailableServices`, `findProvidingContainer`) switches to these helpers. Spec review greps for `_resolvers` (must be 0 hits in `src/hook`).

### 3.4 Identity

`aui-N` from the existing WeakRef registry (`getInstanceId` / `getControllerByInstanceId`) is the only component id in new contracts (`componentId`). `domPath` and `key` stay on existing types for the old sidebar paths and export/import, but new code does not key on them.

### 3.5 Redux shim

- If a real extension is present at `document_start`, wrap it. Otherwise define `window.__REDUX_DEVTOOLS_EXTENSION__` as an accessor whose setter captures a real extension that is injected later, then chain to it. Content-script order between extensions is undefined.
- `connect(options)` returns a connection that records `{ name: options.name, init, send, subscribe listeners }` in `pre.redux.connections` and forwards every call to the real connection if there is one.
- `store.ts` in the full hook uses the recorded `subscribe` listener to send `JUMP_TO_STATE` / `RESET` (capabilities §6).

## 4. Contracts (`src/shared/types.ts` additions)

Only what the seven features need. All fields are JSON-safe, and values pass through the existing `sanitizeForTransport`.

```ts
// --- envelope for pushed data (hook -> contentscript -> UI)
export type HookEventKind =
  | 'app-started' | 'app-stopped'
  | 'tree-changed'                       // payload: { added: string[]; removed: string[] } (componentIds)
  | 'property-changed'                   // payload: Omit<PropertyChangeRecord, 'componentKey'> & { componentId: string }; newType? is the row type of the new value (push-type-and-load)
  | 'timeline'                           // payload: TimelineRow
  | 'navigation'                         // payload: RouterNavigationEvent
  | 'store-action'                       // payload: StoreActionRecord
  | 'picked'                             // payload: PickedPayload (overlay-highlight-and-reveal)
  | 'picker-cancelled'                   // payload: {} ; emitted when Escape on the page stops the picker (overlay-highlight-and-reveal)
  | 'update-counts';                     // payload: UpdateCountsPayload, totals of the changed componentIds, at most once per frame (update-highlighting)
export interface HookEvent<T = unknown> { kind: HookEventKind; seq: number; t: number; payload: T }
export interface HookBatchMessage { source: 'aurelia-devtools-hook'; v: 1; events: HookEvent[]; dropped: number }
export interface RuntimeHookBatch { type: 'au-devtools:events'; batch: HookBatchMessage }   // contentscript -> UI

// --- UI <-> UI (same tab)
export interface SelectMessage { type: 'au-devtools:select'; tabId: number; componentId: string; origin: 'panel' | 'sidebar' }
export interface PropertyWatchReport { type: 'au-devtools:property-watch'; tabId: number; frameURL: string | null; componentId: string; path: string | string[]; state: PropertyWatchState }   // panel or pane -> devtools page, which keeps the watch in memory (`watch-keeper.ts`) and sets it again after a reload
export interface OpenPanelMessage { type: 'au-devtools:open-panel'; tabId: number; componentId?: string }

// --- components (feature 3)
export interface ComponentNode {
  componentId: string;                   // aui-N
  name: string;                          // definition.name
  kind: 'custom-element' | 'custom-attribute' | 'template-controller' | 'synthetic';
  containerless: boolean;
  inShadowRoot: boolean;
  appIndex: number;
  children: ComponentNode[];
}
export interface ComponentTreeSnapshot { version: 1 | 2; apps: ComponentNode[]; generatedAt: number }

// --- overlay (feature 4)
export interface HighlightRequest { componentId: string | null; label?: boolean }   // null clears
export interface PickedPayload { componentId: string }                              // 'picked' event

// --- timeline (feature 5)
export type TimelineLayer = 'events' | 'event-bus' | 'lifecycle' | 'navigation';
export interface TimelineRow {
  id: string; layer: TimelineLayer; t: number; duration?: number;
  title: string;                          // 'click', 'counter:changed', 'navigation-end' (router channel without 'au:router:'), 'activate'
  componentId?: string; componentName?: string;
  payload?: unknown;                      // sanitized
  seq: number;                            // strictly increasing, for getTimeline(sinceSeq) catch-up
  detail?: Record<string, string | number | boolean | null>;   // Event-section fields: target, handler, channel, subscribers, instructions, trigger, id, error, from, to
}
export interface TimelineConfig { recording: boolean; layers: TimelineLayer[]; bufferSize: number }
export interface TimelineSnapshot { rows: TimelineRow[]; dropped: number; config: TimelineConfig }

// --- router (feature 6)
export interface RouteNodeInfo {
  id: string;                  // parent id + '/' + path; stable selection key across refreshes
  componentId?: string;        // aui-N of the rendered instance; active nodes only
  path: string; finalPath: string; component: string | null;
  params: Record<string, string>; queryParams: Record<string, string>;
  data: unknown; title: string | null; active: boolean; children: RouteNodeInfo[];
  config: RouteConfigInfo; lazy: boolean; hooks: RouteHookInfo[] | null; configError?: string; hooksError?: string;   // router-route-details; hooks null: lazy route not loaded
}
export interface RouterSnapshot {
  status: 'ok' | 'no-router' | 'unsupported';   // unsupported: router-direct, v1
  current: { path: string; url: string; title: string | null } | null;
  tree: RouteNodeInfo | null;
  isNavigating: boolean;
}
// router-route-details
export interface RouteConfigInfo { viewport: string; transitionPlan: string; caseSensitive: boolean; nav: boolean; id?: string; redirectTo?: string; fallback?: string }
export type RouteHookName = 'canLoad' | 'loading' | 'loaded' | 'canUnload' | 'unloading';
export interface RouteHookInfo { name: RouteHookName; owner: string; source: 'component' | 'lifecycle' }
export type RouteSourceTarget = number | 'fallback';   // index into the node's own hooks, or the fallback component; omitted: the route component
export interface RouterNavigationEvent { channel: string; id: number | null; instructions: string; trigger: string | null; error?: string }

// --- store (feature 8)
export interface StoreInfo { name: string; source: 'state' | 'store-v1' | 'redux-shim' }
// state is left out (stateOmitted: true) when it is too large to push or snapshot; read it with getStoreState
export interface StoreActionRecord { store: string; index: number; t: number; action: unknown; state?: unknown; stateOmitted?: true }
export interface StoreSnapshot {
  status: 'ok' | 'none'; stores: StoreInfo[]; state: unknown; actions: StoreActionRecord[];
  store?: string;           // name of the store this snapshot describes
  currentIndex: number;     // record the page holds now
  timeTravel: boolean;      // false when the own DevTools connection failed
}
export type StoreCommandResult = { ok: true } | { error: string };

// --- update highlighting
export interface UpdateCountsPayload { counts: Record<string, number> }
export interface UpdateHighlightStatus { enabled: boolean; status: 'ok' | 'pending' | 'unsupported' }
export interface UpdateFlash { componentId: string; name: string; count: number; rect: { x: number; y: number; width: number; height: number } }

// --- message bus tab
export interface MessagingName { name: string; count: number }
export interface MessagingChannel extends MessagingName { framework: boolean; opaque: boolean }   // framework: au: or i18n:, opaque: au:router:
export type MessagingPart<T> = T[] | null | 'unavailable' | { error: string };                  // null: instance absent
export interface MessagingApp { appIndex: number; version: 1 | 2; channels: MessagingPart<MessagingChannel>; types: MessagingPart<MessagingName>; signals: MessagingPart<MessagingName> }
export interface MessagingSnapshot { apps: MessagingApp[] }
export type MessagingGroup = 'channel' | 'type' | 'signal';
export interface MessagingListener { label: string; bound?: true; kind?: 'text' | 'interp' | 'vc' | 'flush'; ownerId?: string; ownerName?: string }
export interface MessagingListeners { opaque: boolean; rows: MessagingListener[] }
export type DispatchSignalResult = { ok: true } | { error: string };
// ConsoleLogTarget gains { kind: 'listener'; appIndex: number; group: MessagingGroup; name: string; index: number }

// --- DevTools lifetime (page-bound, see §5)
export const DEVTOOLS_PAGE_PORT_PREFIX = 'au-devtools-page:';                  // port name: prefix + tabId (devtools page -> background)
export interface DevtoolsClosedMessage { type: 'au-devtools:devtools-closed' }  // background -> contentscript (tabs.sendMessage)
export interface ContentToPageMessage { source: 'aurelia-devtools-content'; type: 'devtools-closed' }   // contentscript -> page (window.postMessage)
```

Existing `TimelineEvent`, `EventInteractionRecord`, `RouteSnapshot` and `ComponentTreeNode` stay for the current sidebar paths. Each new tab uses the new types. Old types are deleted only by the change that removes their last user (for example, `app-timeline-tab` removes the per-component timeline and then `EventInteractionRecord` if it is unused).

### 4.1 Hook methods (pull)

Members of the hook object built in `src/hook/install.ts` (the `AureliaHooks` interface in `types.ts` was deleted in round 37, audit 12, because nothing used it):

| Feature | Methods |
|---|---|
| 1 | `getApps(): { version: 1 \| 2; host: string; startedAt: number }[]`, `setStreaming(on: boolean): void` |
| 3 | `getComponentTreeV2(): ComponentTreeSnapshot`, `watchComponent(id) / unwatchComponent(id)` (subscribe through `vm.$observers`), `setPropertyById(id, name, value)` |
| 4 | `highlight(req: HighlightRequest)`, `startPicker() / stopPicker()`, `getPickedComponentId(): string \| null`, `getComponentHost(id)`, `getComponentType(id)` |
| 5 | `configureTimeline(cfg?: Partial<TimelineConfig>): TimelineConfig` (no argument reads the config), `getTimeline(sinceSeq?: number): TimelineSnapshot`, `clearTimeline(): true` |
| 6 | `getRouterSnapshot(): RouterSnapshot \| { error: string }`, `routerLoad(path: string): boolean \| { error: string }` (synchronous, because `inspectedWindow.eval` cannot await: `true` means started, `false` means no supported router; the UI correlates the outcome through the next `navigation` start event and its matching end, cancel or error event). Debug host: `openRouteSource(routeId: string, target?: RouteSourceTarget): Promise<SourceNavResult>` runs `inspect()` on `getRouteSource` (router-route-details) |
| page-only (inside `inspect()` evals, never transported) | `getComponentHost(id): Node \| null`, `getComponentType(id): Function \| null`, `getRouteSource(routeId: string, target?: RouteSourceTarget): Function \| { error: string }` (router-route-details) |
| 8 | `getStoreSnapshot(name?: string): StoreSnapshot | { error: string }`, `getStoreState(name: string, index: number): unknown | { error: string }` (full state of one kept record, for `stateOmitted` rows), `storeJumpTo(name: string, index: number): StoreCommandResult`, `storeReset(name: string): StoreCommandResult` |
| performance-track | `configurePerformanceTrack(cfg?: { enabled?: boolean }): PerformanceTrackConfig \| { error: string }` (no argument reads the state; `PerformanceTrackConfig = { enabled: boolean; version: 1 \| 2 \| null }`). Pull only: entries go to Chrome's Performance panel through `performance.measure`, nothing is pushed to the UI |
| dirty-checked-filter | `getDirtyChecked(): string[] \| { error: string }`: ids of the rendered components of either version with a subscribed dirty-check observer (`observeState`) under a name without `$` or `_`. Read on demand for `has:dirty` in Find component; runs no getter |
| update-highlighting | `enableUpdateHighlight(on: boolean, outline = true): UpdateHighlightStatus | { error: string }` (outline false: counts and recent updates only, no boxes, host or rect reads; it is the user's wish only, an agent's recording tracks updates beside it without outline or `update-counts`), `getUpdateCounts(): Record<string, number>`, `clearUpdateCounts(): true`, `getUpdateFlashes(): UpdateFlash[]` (read-only test seam). Counts keyed by `aui-N`; totals pushed as `update-counts` while streaming |
| reactivity-graph | `getReactivity(componentId: string): ReactivitySnapshot \| { error: string }` (`{ error: 'unsupported' }` for Aurelia 1). Built from the component's own readers (`controller.bindings` incl. interpolation `partBindings`, watchers, getter `ComputedObserver`s in `vm.$observers`) through `obs.o`; keys resolve by reverse lookup in `$observers`, then `o`/`k`. Binding ids come from the same `templateBindingIds` helper as the Template snapshot. Pull only; the UI reloads on the existing `property-changed` push / poll fallback |
| message-bus-tab | `getMessagingSnapshot(): MessagingSnapshot \| { error: string }` (counts only; works on Aurelia 1 and 2, `{ error: 'unsupported' }` only from an older hook), `getMessagingListeners(appIndex, group, name): MessagingListeners \| { error: string }` (`{ error: 'gone' }` for a vanished name), `dispatchSignal(appIndex, name): DispatchSignalResult`; page-only `getMessagingSource(appIndex, group, name, index): Function \| false \| { error: string }` (`false` for opaque channels and signals). Debug host: `openMessagingSource(...)` runs `inspect()` on it like `openRouteSource`; logging reuses `logToConsole({ kind: 'listener', ... })`. Instances found only through `getByName(root container, 'IEventAggregator' \| 'ISignaler')` |
| profiler-tab | `startProfiling(): ProfilingStatus \| { error: string }` (`{ error: 'unsupported' }` for Aurelia 1), `stopProfiling(): ProfileSnapshot \| { error: string }` (`{ error: 'not recording' }` when there is no recording; also returns a recording that stopped itself at a cap, once), `getProfilingStatus(): ProfilingStatus`. Spans come from the lifecycle wrapper and update times from the `updateTarget` wrapper; both check `profiler.on` and read the clock only while it is set. Pull only. Stopped and dropped by the devtools-closed message |

Eval rules: arguments are always embedded with `JSON.stringify`. Every call is wrapped in `try` and returns a typed error object (`{ error: string }`) rather than throwing, so each section can show its own Retry. UI code never evaluates strings that came from the page.

## 5. Event streaming

```
MAIN world                         ISOLATED world               extension pages (same DevTools window)
hook.stream.emit(e) --batch--> window.postMessage ----> contentscript.ts ----> chrome.runtime.sendMessage
 (ring buffer, flush 100 ms     {source:'aurelia-devtools-hook'}  checks source + v,        {type:'au-devtools:events'}
  or 50 events)                                                   forwards unchanged       -> SidebarDebugHost.onRuntimeMessage
                                                                                               filters sender.tab.id === inspectedWindow.tabId
                                                                                               and sender.frameId === 0
```

Decisions:
- **Push transport: `window.postMessage` -> content script -> `runtime.sendMessage`.** This reuses the existing forwarder path, needs no background relay and no ports, and the MV3 service worker can sleep. `postMessage` uses structured clone with defined cross-world semantics. Today's `CustomEvent` `detail` forwarding (`aurelia-devtools:interaction|property-change|tree-change`) keeps working until the change that replaces each event deletes it.
- **Tab filter is mandatory.** `runtime.sendMessage` from a content script reaches every extension page, including the DevTools of other tabs. `onRuntimeMessage` must drop messages where `sender.tab.id !== chrome.devtools.inspectedWindow.tabId`. This is a latent bug today. The selected frame only: `frameId === 0` for the top frame; for an iframe chosen in the panel (or followed by the Elements pane) `sender.url` without its hash, then the remembered `frameId` (`iframe-apps`, R6-6). Since round 42 (R42-4) the panel reads several frames: batches from its selected frame are passed whole; from the top frame and its expanded frame rows only `tree-changed` is passed, as `onFrameTreeChanged(frame)`.
- **Streaming is gated.** The hook only posts when `setStreaming(true)` is set. `devtools.ts` is the only caller: it tracks the panel's and the sidebar pane's `onShown`/`onHidden`, dispatches `au-devtools:visibility` to both windows, and calls `setStreaming(panelVisible || sidebarVisible)` when that value changes and after each hook (re)install (controller-component-tree D0). The panel and sidebar windows never call it. When streaming is off, events stay in the ring buffer and the UI catches up with `getTimeline(sinceSeq)` (pull) when it is shown again. `seq` gaps or `dropped > 0` make the UI show "N events dropped".
- **Polling that remains:** the detection poll (2 s) runs only until detected, then stops. The picker poll is replaced by a `picked` event (`stream.emit('picked', { componentId })`). Exception: when streaming is unavailable (no `setStreaming`, or it fails), `SidebarDebugHost` pulls `getPickedComponentId()` every 250 ms, only while the picker is active (overlay-highlight-and-reveal D4). The property poll (500 ms) is replaced by `property-changed` push from `$observers` subscriptions, with the poll kept as a fallback when `watchComponent` returns false (v1, plain fields without observers).
- **Upgrade path, not built now:** if message volume or SW lifetime becomes a problem, switch to a long-lived `runtime.connect` port from the content script, relayed by the background via `tabId`. The envelope (`HookBatchMessage`) stays the same, so only `contentscript.ts` and `onRuntimeMessage` change.

**Page-bound direction (DevTools lifetime).** The page learns that DevTools closed through: devtools page -> background (a `runtime.connect` port named `DEVTOOLS_PAGE_PORT_PREFIX + tabId`, held for the devtools page's life) -> on that port's disconnect the background sends a `DevtoolsClosedMessage` with `tabs.sendMessage(tabId)` -> `contentscript.ts` posts a `ContentToPageMessage` with `window.postMessage` -> the hook's `message` listener (checks `event.source === window`) stops streaming, the performance track and update highlighting. Stored prefs are untouched; `devtools.ts` re-applies them after every hook install.

### 5.1 Selection sync

- Panel -> Elements: `inspect(hook.getComponentHost(id))` when "follow selection" is on. The sidebar already follows `$0`, so it follows the panel for free.
- Elements -> panel: the panel subscribes to `chrome.devtools.panels.elements.onSelectionChanged` itself (available in any devtools extension page) and maps `$0` to `componentId` with a pull call.
- Sidebar "Open in Aurelia panel": `runtime.sendMessage<OpenPanelMessage>`. `devtools.ts` calls `panel.show()` if it exists (Chrome 140+). The panel receives the same message and calls `selectComponent(componentId)` (controller-component-tree design 13), which fills the inspector and selects, reveals and focuses the tree row. On older Chrome the link only preselects and shows "Switch to the Aurelia tab".
- `SelectMessage` is used only where the two paths above do not apply (for example, a selection in the panel while follow is off). Both receivers filter on `tabId`.

Page-bound direction (DevTools lifetime): `devtools.ts` holds `chrome.runtime.connect({ name: DEVTOOLS_PAGE_PORT_PREFIX + tabId })` for its whole life and reconnects when it drops. `background.ts` answers the port's `onDisconnect` with `chrome.tabs.sendMessage(tabId, DevtoolsClosedMessage)`, `contentscript.ts` relays it as a `ContentToPageMessage` through `window.postMessage`, and the hook (checking `event.source === window`) stops streaming and turns the performance track off. Stored settings that the hook must follow are applied by `devtools.ts` from one pref-to-hook table after every hook install, after a port reconnect and on `storage` events, so they survive navigation with no surface open.

## 6. Performance budgets

| Item | Budget | Check |
|---|---|---|
| Pre-hook size / startup | ≤ 4096 bytes built (user, 2026-12-20; was 3840 from round 16); < 0.5 ms; 0 patches | Build size assert in `e2e/tests/prehook.spec.ts` on `dist/build/prehook.js`; e2e timing via `performance.now()` around the script is optional |
| Hook with DevTools closed | Not installed | e2e: `__au_devtools_installed__` is undefined before the hook is injected |
| Patched functions when not recording | One boolean check, no allocation | Unit: call the patched fn N times with recording off and assert the buffer is empty and the original was called once per call |
| Tree snapshot | ≤ 50 ms page time for 1,000 controllers; payload ≤ 1 MB | Unit perf smoke on a synthetic tree (loose bound, ≤ 200 ms in CI) |
| Selection -> inspector visible | ≤ 150 ms on the fixture | e2e |
| Live property update latency | ≤ 500 ms (roadmap) | e2e |
| Push batches | ≤ 10 msgs/s, ≤ 50 events each, ≤ 256 KB each; ring buffer 500 (setting) in hook, 200 in pre-hook | Unit test on `stream.ts` |
| UI | Above 300 visible rows `<tree-view>` renders a window (viewport + 40 rows, ≤ 120 at 1080p); snapshot-to-paint ≤ 100 ms for 1,000 components (CI bound 300 ms) | Unit (`tests/tree-view.spec.ts`) and e2e `tree-virtualisation-devtools.spec.ts` on `?many=1000` |
| Store states | ≤ 8 MiB of kept state JSON per store (oldest after row 0 dropped); no diff when a state's JSON is over 1 MiB; nothing copied while paused | Unit (`tests/hook-store.spec.ts`) |
| Hidden UI | No timers running while the panel/pane is hidden | Unit test on panel-app with a fake host |

## 7. Aurelia v1 compatibility

- v1 keeps today's paths: DOM scan via `element.au`, the existing inspector sections, and `aurelia-composed` detection (now also seen by the pre-hook).
- Every new hook method checks the version first. v1 returns `status: 'unsupported'` (router), `status: 'none'` (store) or the old data shape (tree via the existing `getComponentTree` adapted to `ComponentTreeSnapshot`, since an adapter is cheaper than two tree renderers).
- New tabs show "Not supported in this version" as `.empty.small` for v1 (design-constraints §7). The Timeline tab supports only the Navigation layer for v1 (the existing `history` wrap); other layers are disabled with a note.
- `store-v1` / aurelia-store v1 get no UI in this iteration, but the shim records their connections already (they call `send` per dispatch). That makes the follow-up change mostly UI work.
- Regression guard: existing v1 unit tests stay green. There is no v1 fixture app. Adding one is out of scope and is noted as a risk.

## 8. Testing strategy

**Unit tests (`bun test`, happy-dom), the per-change gate:**
- New hook modules are pure functions over fakes. `di.ts` uses a fake container whose `Map` values have `$isResolver`, and `_state` on a resolver. `tree.ts` uses happy-dom elements, comment nodes and an attached `shadowRoot` with fake `$au` controllers. `timeline.ts` patches a fake `ListenerBinding`-named prototype and checks the recording flag. `store.ts` and the shim use a fake `__REDUX_DEVTOOLS_EXTENSION__` and test chaining, `JUMP_TO_STATE` and installing after a late setter. `stream.ts` tests the ring cap, `dropped` count and batch flush with fake timers.
- Pre-hook: run the built module in happy-dom, dispatch `au-started` with a `detail` and assert `apps`. Test opt-out removal at `DOMContentLoaded`.
- UI: shared components (`tree-view` keyboard, `split-pane` keyboard, `tab-bar`) tested like `property-list.spec.ts`. `SidebarDebugHost` tests cover eval strings (`inspect(...)`, `JSON.stringify` args) and the `tabId`/`frameId` filter.
- Tokens: a unit test parses `tokens.css` and asserts 4.5:1 for text tokens in both themes.
- Baseline 244 must stay green in every change. Each change adds its tests, and none delete existing ones without replacing them.

**Playwright (`e2e/`):** the default fixture `build` (port 4192, started by the Playwright config with `vite preview --port 4192 --strictPort`, so it never meets a developer dev server on Vite's default 4173) bundles Aurelia's dev imports and is not mangled (capabilities §13.0). Production coverage has one shared setup, owned by `update-highlighting` (design D9): fixture script `build:prod` (`vite build --mode production --outDir dist-prod`) served by a second Playwright `webServer` on port 4174. Tests that claim production coverage open `http://localhost:4174`; no change adds another production switch. Reuse guard (round 46, `e2e-server-isolation`): Playwright reuses any server whose URL answers, so `e2e/global-setup.ts` checks every port before the first test, the v2 builds through the preview-only `/__e2e-fixture` marker with their `outDir` (4192 `dist`, 4174 `dist-prod`, 4176 `dist-docs`) and the v1 server through its page loading `/dist/app.js`, and fails with the port and what answered. It never stops a process: the user's servers on 4173, 4180, 4181 and 5173 are never started, reused or stopped by the suite.
- Pre-hook tests: open the fixture with no DevTools and assert the global, `apps.length === 1`, the `?hideProp` variant and the opt-out variants.
- Full-hook tests: add a helper `injectHook(page)` = `page.addScriptTag({ path: 'dist/build/hook.js' })`, which simulates the DevTools eval in the MAIN world. Then call hook methods through `page.evaluate`. This tests the contract of §4.1 without driving DevTools.
- UI tests: load `chrome-extension://<id>/panel.html` and `sidebar.html` directly (as `sidebar.spec.ts` does) and drive state through the view-model. Roles, focus order, states and both themes are checked with no screenshots.
- Fixture additions, owned by the change that first needs them: containerless CE, `if`/`repeat` and shadow-DOM CE (feature 3), `@aurelia/router` routes (6), `@aurelia/state` store (8), `?hideProp` and opt-out query flags (1).
- Known gap: real DevTools <-> page wiring (`inspectedWindow.eval`, `panel.show`, `onSelectionChanged`) is not e2e-testable in Playwright. It is covered by unit tests with a `chrome` mock and a manual checklist per change.

## 9. Order and dependencies

```
main-world-early-hook ──┬──> controller-component-tree ──> overlay-highlight-and-reveal ──> app-timeline-tab ──> router-tab ──> state-store-tab
aurelia-panel-shell ────┘          (needs both)                (needs tree ids + panel)      (needs 1, 2)         (1, 2, 5)     (1, 2, 5)
```

Recommended implementation order:
1. `main-world-early-hook` and `aurelia-panel-shell` in parallel (no shared files except `manifest.json`, `vite.config.mjs`, `package.json` build script and `types.ts` additions; merge order: hook first).
2. `controller-component-tree`
3. `overlay-highlight-and-reveal`
4. `app-timeline-tab`
5. `router-tab`
6. `state-store-tab` (may slip to the next iteration)

Notes:
- `overlay-highlight-and-reveal` goes after the tree because the picker "focuses the tree row" and containerless rects need `controller.nodes` from the tree registry. It could run in parallel with the timeline if staffed. Its `picked` push needs `stream.ts` before it is applied, so `stream.ts` cannot be owned by `app-timeline-tab`. Timeline and route rows highlight through its shared `highlight-source` attribute, not by calling `highlight` directly.
- Timeline Navigation rows come only from `app-timeline-tab`'s `EventAggregator.publish` patch. `router-tab` emits the `navigation` `HookEventKind` from its own `subscribe` tap for Router History and writes no Timeline rows, so each router event gives one row. `router-tab` goes after `app-timeline-tab` because the timeline deletes `installRouterEventTap`.
- The push path (`stream.ts`, `setStreaming`, the content-script forwarder and the filtered receiver) is built by `controller-component-tree`, its first consumer. Later changes only call `emit`.
- Shared-file hot spots, which should be touched by one change at a time: `install.ts`, `types.ts`, `sidebar-debug-host.ts`, `manifest.json`, `vite.config.mjs`. Each change appends to `types.ts` in its own block, commented with the change id.

## 10. Drift checklist (Architect review of every change's specs and diff)

- [ ] No `_resolvers`, `_resolver`, `hooks.Aurelia` reads, `[au-started]` selectors, or `globalThis.ListenerBinding` lookups in new or touched code.
- [ ] Page-side access uses only the members in §1.4. A namecache name is always read together with the long name (`x._scope ?? x.s`).
- [ ] New UI <-> hook calls are methods on the hook object, typed in `types.ts`, with `JSON.stringify` args and `{ error }` results.
- [ ] New pushed data uses `HookEvent` / `HookBatchMessage`. Receivers filter on `tabId` and `frameId`.
- [ ] Nothing new runs while DevTools is closed, except pre-hook listeners. Patches no-op when not recording.
- [ ] `chrome.*` is called only in `sidebar-debug-host.ts` and `devtools.ts`.
- [ ] The inspector is one element used by both surfaces. Tokens come from `tokens.css` only.
- [ ] v1 path either works as before or says what needs Aurelia 2 and points to what works.
- [ ] New UI copy follows the glossary in `design-constraints.md` §10 Words.
- [ ] `bun test` is green (≥ 244 plus new tests). The e2e for the change's acceptance criteria is added. No source changes outside the change's declared files without a note.

## 11. Risks and open questions

| Risk | Mitigation / owner |
|---|---|
| `panel.show()` needs Chrome 140. Older versions cannot switch panels programmatically. | The fallback hint in §5.1 is acceptable. PO should confirm. |
| The pre-hook runs on every page and frame. Bugs there affect all browsing. | Keep it ≤ 4 KB, wrap everything in try/catch, no patches, and an e2e on a non-Aurelia page asserting no console errors. |
| Redux shim conflicts with the real Redux DevTools extension (injection order). | Accessor-based chaining (§3.5) with a unit test for both orders. |
| Opt-out can only be checked after parse, so the global briefly exists on opted-out pages. | It is deleted at `DOMContentLoaded`. Document this in README "Opting out". |
| There is no v1 fixture, so v1 regressions are only caught by unit tests. | Accepted for this iteration (roadmap defers v1 parity). |
| `install.ts` is a 3.9k-line hot spot, which causes merge conflicts between changes. | Sequential order in §9. New logic lives in sibling modules. |

## 12. Round 6 decisions (2026-12-04)

Owner: Architect with the Project Owner. Binding for the six changes of roadmap "Next: round 6"; each change's `design.md` under `openspec/changes/<id>/` holds the detail. Principles §1 hold unchanged. **No new manifest permission and no new extension dependency** in any of the six.

| Id | Change | Decision | Why |
|---|---|---|---|
| R6-1 | `tree-virtualisation` | Windowing lives inside `<tree-view>` only, above 300 visible rows, with one full-height spacer under an absolutely positioned window of rows and a cached flat row list (no tree walk on scroll). Callers scroll with `TreeView.scrollToRow(id)`. The scroll container is the nearest scrolling ancestor. | One shared component serves five trees; below the threshold nothing changes, so existing specs stay valid. |
| R6-2 | `profiler-tab` | Pull only: `startProfiling` / `stopProfiling` / `getProfilingStatus`. Spans come from the existing lifecycle wrapper and update times from the existing `updateTarget` wrapper, whose gates gain a profiler flag. Frames close on `requestAnimationFrame` (100 ms timeout fallback). Pure helpers in `src/shared/profile.ts`; SVG drawn by Aurelia templates. Built: update time also drawn as one "update" bar per component (`ProfileUpdate.start`); bars are nested `<svg>` elements in percent, so text clips to the bar. | No new patches, one flag check while off; a profile is read once, so pushing would only compete with the app. |
| R6-3 | `reactivity-graph-svg` | Pure model and layered layout in `src/sidebar/reactivity-graph.ts` (columns by getter depth, one barycenter pass each way, Bézier edges); no hook change; graph only at ≥ 480 px inspector width, capped at 120 vertices. | The data exists (`getReactivity`); a small deterministic layout is testable without a DOM and needs no library. |
| R6-4 | `plugin-api-v2` | Page API = window CustomEvents in the MAIN world (`aurelia-devtools-plugin-register` / `-unregister`, `api: 2`, functions in `detail`), re-registration on `aurelia-devtools-ready`; providers are called only on pull and isolated per plugin; only the plugin list is pushed (`plugins-changed`). Built-in i18n / dialog / validation use the same registry and read services through the resolver map (`registeredInstance`, following one alias; never `container.get`). `getPlugins()` lists the registry without calling plugins, so collapsed sections and the tab decision run no plugin code. Legacy `aurelia-devtools-panel-*` events feed the registry. The pre-hook is not touched. | Framework-neutral, works on v1 and v2 with no import; keeps the 4 KB pre-hook budget; one path for built-ins and third parties. |
| R6-5 | `open-in-editor` (done) | Resolution in the debug host (caches in `src/sidebar/source-locator.ts`, fed `scripts()`/`fetchText()` by the debug host; settings and the shared open path in `src/sidebar/editor-opener.ts`; JetBrains IDEs is the default preset): the page returns `Function.prototype.toString` text (or a known stack site); scripts come from `chrome.devtools.inspectedWindow.getResources()` + `getContent`; the map from `sourceMappingURL` (inline or `fetch`); hand-rolled VLQ in `src/shared/source-map.ts`; path join, root guard and template fill in `src/shared/editor-link.ts`. `http(s)` templates are fetched, other schemes go through `window.open`, the clipboard is the fallback. | `getResources` is part of the devtools API; map fetches are covered by the existing `host_permissions` (`http://*/*`, `https://*/*`, `file:///*`). No `chrome.debugger`. Only paths inside the user-set root reach a URL. |
| R6-6 | `iframe-apps` (done; panel part replaced by R42-4) | One frame at a time per surface; the Elements sidebar follows the selected element's frame (user decision), so `au-devtools:frame` carries `surface` and `devtools.ts` streams and applies prefs in the frames of the shown surfaces. Every debug-host eval goes through `evalIn`, which adds `{ frameURL }`; `devtools.ts` installs the hook, streaming and the pref table in the selected frame on `au-devtools:frame`; the stream receiver accepts the selected frame by `sender.url` (the top frame stays `frameId === 0`). Discovery = `getResources()` documents + one probe eval per frame reading the pre-hook's `apps`. | No `webNavigation` permission needed; the pre-hook already runs in all frames; one targeted frame keeps every contract (`aui-N` ids, pull/push) unchanged. |

### 12.1 Contract additions (`src/shared/types.ts`)

Each change appends its own block, as in §9.

```ts
// --- profiler-tab
export interface ProfileSpan { componentId: string; name: string; hook: 'activate' | 'deactivate'; start: number; end: number; parentId: string | null; async?: true }
export interface ProfileUpdate { componentId: string; name: string; count: number; time: number }
export interface ProfileFrame { index: number; start: number; end: number; spans: ProfileSpan[]; updates: ProfileUpdate[] }
export interface ProfileSnapshot { version: 2; startedAt: number; stoppedAt: number; truncated: boolean; frames: ProfileFrame[] }
export interface ProfilingStatus { recording: boolean; frames: number; spans: number; truncated: boolean }

// --- plugin-api-v2   (HookEventKind gains 'plugins-changed', payload { ids: string[] })
export interface PluginRow { label: string; value: unknown; hint?: string }
export interface PluginTable { columns: string[]; rows: unknown[][] }
export interface PluginSection { title: string; rows?: PluginRow[]; table?: PluginTable }
export interface PluginAction { id: string; label: string; choices?: string[]; value?: string }
export interface PluginContent { summary?: string; sections: PluginSection[]; actions?: PluginAction[]; truncated?: true }
export interface PluginInfo { id: string; label: string; order: number; builtIn: boolean; hasPanel: boolean; hasInspector: boolean }
export interface PluginResult { id: string; label: string; order: number; builtIn: boolean; content?: PluginContent; error?: string; slowMs?: number }
export type PluginActionResult = { ok: true } | { error: string };

// --- iframe-apps
export interface InspectedFrame { url: string | null; label: string; apps: number; version: 1 | 2 | null; inspectable: boolean }
export interface FrameSelectMessage { type: 'au-devtools:frame'; tabId: number; frameURL: string | null; surface: 'panel' | 'sidebar' }
```

`tree-virtualisation`, `reactivity-graph-svg` and `open-in-editor` add no contract types (`open-in-editor` keeps its `EditorTarget` local to the debug host).

### 12.2 Hook methods (additions to §4.1)

| Feature | Methods |
|---|---|
| profiler-tab | `startProfiling(): ProfilingStatus \| { error }` (`{ error: 'unsupported' }` on Aurelia 1), `stopProfiling(): ProfileSnapshot \| { error }`, `getProfilingStatus(): ProfilingStatus`. Stopped and cleared by the devtools-closed message |
| plugin-api-v2 | `getPlugins(): PluginInfo[]`, `getPluginPanels(id?): PluginResult[] \| { error }`, `getPluginSections(componentId, ids?): PluginResult[] \| { error }`, `runPluginAction(pluginId, actionId, value?, componentId?): PluginActionResult`; replaces `getExternalPanelsSnapshot` |
| open-in-editor | none; a page-only eval returns the function text from the existing `getComponentType` / `getRouteSource` / `getMessagingSource` lookups |
| iframe-apps | none; the same methods, evaluated with `{ frameURL }` |

### 12.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Tree with 1,000 components | ≤ 120 rendered rows; snapshot to paint ≤ 100 ms; no tree walk on scroll |
| Profiler | off: one flag check per wrapped call; on: ≤ 2 `now()` + 1 allocation per span; caps 500 frames / 20,000 spans; snapshot ≤ 4 MB |
| Reactivity graph | layout of 120 vertices ≤ 10 ms; re-layout only on a new snapshot |
| Plugin providers | called only on pull; > 50 ms flagged; ≤ 64 KB per plugin per pull |
| Open in editor | first open ≤ 1.5 s, cached ≤ 100 ms; caches dropped on navigation |
| Frame discovery | one probe per document per run, debounced 300 ms, only while the panel is shown |

### 12.4 Drift checklist additions (§10)

- [ ] No `chrome.devtools.inspectedWindow.eval` outside `SidebarDebugHost.evalAt` and `devtools.ts` (`iframe-apps`; a unit test checks the debug host).
- [ ] Plugin provider functions are called only from `getPluginPanels` / `getPluginSections` / `runPluginAction`.
- [ ] Editor URLs are built only by `editor-link.ts`, and only for paths inside the root.
- [ ] The profiler and update timing read the clock only while profiling.

### 12.5 Risks

| Risk | Mitigation / owner |
|---|---|
| `inspectedWindow.eval` with `frameURL` may not reach cross-origin (out-of-process) iframes from an extension | Resolved: the spike reached them (`aurelia-capabilities.md` §16); frames DevTools cannot find are listed as "(cannot inspect)" |
| DevTools extension pages may not hand custom URL schemes (`vscode://`) to the OS | `open-in-editor` task 1.1 spike; clipboard fallback |
| The plugin page API becomes a public contract | `api: 2` field, unknown fields ignored, documented as experimental |
| Profiler wall time includes awaited work in `activate` | Awaited time (promise returned to settled) shown apart: dashed bar segment, "awaited" in the detail lines, Awaited column in Ranked; self time excludes it |

## 13. Round 7 decisions (2026-12-05)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 7"; each change's `design.md` under `openspec/changes/<id>/` holds the detail. Research: `workspaces-interop.md` (platform behaviour, verified against devtools-frontend) and `ux-audit-round-7.md`. Principles §1 hold unchanged. **No new manifest permission and no new extension dependency** in any of the six; no `chrome.debugger`.

| Id | Change | Decision | Why |
|---|---|---|---|
| R7-1 | `workspace-first-sources` | Code navigation order: workspace file (implicit) -> source-mapped original -> bundle -> plain error. Function targets keep `inspect(fn)`. Stack sites are mapped with `SourceLocator.locate` (which now also returns the original URL: `new URL(sourceRoot + source, mapUrl).href`, non-hierarchical schemes such as `webpack://` kept as written) and opened with `openResource(originalUrl)`; on `{ isError }` the bundle position opens. `openSite` reads the callback status. Never pass `file://` to `openResource`. Site opens return `SiteOpenResult { ok, message }`; `navigate()` maps it back to `SourceNavResult`. `DefinitionInfo.hasType` lets the UI disable Open up front. | DevTools swaps in the bound workspace file for any request aimed at the page file or original (`TabbedEditorContainer.showFile`), so the extension needs no workspace API and no permission; `file://` would need the "Allow access to file URLs" toggle. |
| R7-2 | `workspace-editor-root` | The debug host reads `/.well-known/appspecific/com.chrome.devtools.json` with `fetchText` for local origins only (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`), once per origin and page load; pure validation in `src/shared/workspace-root.ts`. Effective editor root = saved root, else detected root; the detected root is never written to `localStorage` by itself. | Removes the main Open in editor dead end with data the dev server already publishes; extension pages may fetch under the existing `host_permissions`; local-only keeps real sites untouched. |
| R7-3 | `lifecycle-hook-navigation` | New page lookup `getLifecycleHookSource(componentKey, hook)` on `controller.viewModel` (own function, then prototype chain below `Object.prototype`; lifecycle names only). Sources via `inspect`, editor via function text. Header Open in editor icon + Alt+Shift+O (matched by `KeyO`). | Same proven paths as the component class; works on v1 and v2 with public API only. |
| R7-4 | `settings-page` | Settings is a shell state (`settingsOpen`), not a tab: content area swapped, tab views kept alive under the `hidden` attribute (panel: `visibility: hidden` in a shared grid cell, so virtual lists keep their scroll), polling tabs treat it as hidden. One shortcut table `src/shared/shortcuts.ts`, checked against `shortcuts.adoc` by a unit test. `?` by `event.key`. | Keeps every setting's live link to the shell (an `options_page` would not have it); one table stops UI and docs drifting. |
| R7-5 | `cross-panel-links` | One V8 stack parser in `src/shared/stack.ts`, shared by the hook (`siteFromStack`) and a `<stack-trace>` element. Panel-only "Show in Services" through the shell (`showRegistration`). `OpenPanelMessage` gains `tab?`. | Links reuse existing navigation paths; nothing new runs on the page. |
| R7-6 | `plain-words` | A UI glossary in `design-constraints.md` binds future copy; one Clear shortcut (Ctrl+L / Cmd+L) through a shared `isClearShortcut`; Aurelia 1 tab notes via a `note` on tab entries. | Consistency is cheapest when written down once and checked in review. |

### 13.1 Contract additions (`src/shared/types.ts`)

```ts
// --- workspace-first-sources
export interface SiteOpenResult { ok: boolean; message: string }
// DefinitionInfo gains: hasType: boolean

// --- cross-panel-links   (StackFrame lives in src/shared/stack.ts)
export interface StackFrame { fn: string | null; site: SourceSite | null; raw: string }
// OpenPanelMessage gains: tab?: string
```

`workspace-editor-root`, `lifecycle-hook-navigation` (beyond the local `EditorTarget` member `{ kind: 'lifecycle'; id; hook; componentName }`), `settings-page` and `plain-words` add no contract types.

### 13.2 Hook methods (additions to §4.1)

| Feature | Methods |
|---|---|
| workspace-first-sources | none; `getDefinition` adds `hasType` |
| workspace-editor-root | none (fallback `fetchWorkspaceJson()` only if the spike shows the extension fetch is blocked) |
| lifecycle-hook-navigation | `getLifecycleHookSource(componentKey, hook): Function \| HookCallError` |
| cross-panel-links | none; `siteFromStack` reuses `src/shared/stack.ts` |

### 13.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Open a stack site in Sources | first ≤ 1.5 s (map load), cached ≤ 100 ms + one `openResource` round trip (two on fallback) |
| Workspace root detection | one eval + at most one fetch per origin per page load, not awaited by selection or tree loads |
| Stack trace rendering | parse once per selected row, ≤ 50 frames rendered |
| Settings page | no page evals; hidden tabs pause polling |

### 13.4 Drift checklist additions (§10)

- [ ] No `file:` URL reaches `chrome.devtools.panels.openResource`.
- [ ] Every `openResource` call reads its callback status.
- [ ] `com.chrome.devtools.json` is fetched only for local origins, and its root is used only as the editor root.
- [ ] New UI copy follows the glossary in `design-constraints.md`.
- [ ] New shortcuts are added to `src/shared/shortcuts.ts` (the test fails otherwise once the docs list them).

### 13.5 Risks

| Risk | Mitigation / owner |
|---|---|
| The original URL the extension builds differs from DevTools' `UISourceCode` URL | Unit tests for Vite, webpack and `/@fs/`; `E_NOTFOUND` falls back to the bundle with an honest message (`workspace-first-sources` spike 1.1) |
| The seeded `devtools.file_system_paths` preference changes format | Own e2e spec that fails loudly; product code uses public APIs only |
| The extension fetch of `com.chrome.devtools.json` is blocked | `workspace-editor-root` spike 1.1; hook-side fetch fallback |
| The extension cannot tell whether the workspace folder is connected | The Settings hint is shown whenever a root is detected; the user connects once in Sources > Workspace |

## 14. Round 8 decisions (2026-12-05)

Owner: Architect with the Project Owner and the UX designer. Binding for the four changes of roadmap "Next: round 8"; each change's `design.md` under `openspec/changes/<id>/` holds the detail. Principles §1 hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`.**

| Id | Change | Decision | Why |
|---|---|---|---|
| R8-1 | `devtools-link-handler` | The **devtools page** (only) registers one `chrome.devtools.panels.setOpenResourceHandler(handler)` per DevTools window, without the undocumented `urlScheme` argument. The handler takes `(resource, lineNumber?, columnNumber?)`, 1-based, missing = 1. Resolution in pure `src/devtools/link-handler.ts`: editor not set up -> Sources; page script with a map -> mapped original; compiled `.js/.mjs/.cjs` without a map -> Sources; same-origin or `webpack://` URL -> its project path; outside the root or anything else -> Sources (`openResource`, status read). Root = saved, else detected (`com.chrome.devtools.json`, read by the devtools page itself, once per origin and page load). Custom-scheme editor URLs: `chrome.tabs.update(inspectedTabId, { url })` from the devtools page itself (no `tabs` permission needed for that call; spike 1.1 showed `window.open` there leaves an empty tab). The devtools page is a module script so it shares the source-map code with the surfaces. | The frontend keeps one registration per extension origin per DevTools window, bound to the frame that registered last; the devtools page lives as long as the window, the panel and pane do not. The user's choice ("Link handling") is the opt-in, so the extension needs no switch and no permission. Fallbacks go through `onOpenResource` -> `Revealer`, never the Linkifier, so they cannot loop. |
| R8-2 | `inspector-links` | `ContainerInfo.ownerId` from the controller parent chain; new hook lookups `getSlotNode(componentKey, slotIndex)` and `getServiceSource(containerId, name)`, both used through `inspect()` (Elements / Sources) and `sourceTextVia` (editor). Shell routes "Show in Router" (`showRoute` -> `routerTab.showComponentRoute`). | Same id-only eval and `inspect()` paths as Reveal and Open in Sources; public Controller API and the `Resolver._state` rule only. |
| R8-3 | `timeline-store-links` | The hook keeps `Map<rowId, WeakRef<Element>>` for DOM event rows, pruned with the ring buffer and on clear; `getTimelineTarget(rowId)`. Store records use the Timeline clock (`performance.timeOrigin + performance.now()`). Shell routes `showNavigation({ id?, path? })` and `showTimelineAt(t)` (nearest row within 1 s). | `WeakRef` never keeps removed nodes alive and the map is bounded by the buffer; one clock makes the Store-to-Timeline link a plain comparison. |
| R8-4 | `toolbar-consistency` | One toolbar order (scope, primary, Clear, filter + regex or tree search, chips, spacer, count, Refresh) and a shared `<refresh-button things>` element ("Refresh <things>", "Reload <things> from the page"). Builds after round 7 `plain-words`. | One element stops the icon and wording from drifting again; the order is checked by DOM-order unit tests. |

### 14.1 Contract additions (`src/shared/types.ts`)

```ts
// --- inspector-links
// ContainerInfo gains: ownerId?: string
// debug-host-local EditorTarget gains: { kind: 'service'; containerId: string; name: string }
```

`devtools-link-handler` (local `LinkOutcome` type in `link-handler.ts` only), `timeline-store-links` and `toolbar-consistency` add no contract types.

### 14.2 Hook methods (additions to §4.1)

| Feature | Methods |
|---|---|
| devtools-link-handler | none |
| inspector-links | `getSlotNode(componentKey, slotIndex): Node \| HookCallError`, `getServiceSource(containerId, name): Function \| HookCallError`; `extractContainerHierarchy` adds `ownerId` |
| timeline-store-links | `getTimelineTarget(rowId): Element \| HookCallError` |
| toolbar-consistency | none |

### 14.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| DevTools link to the editor | first click per script ≤ 1.5 s (map load), cached ≤ 100 ms; nothing runs before a click |
| `build/devtools.js` | grows by at most 10 KB minified (`SourceLocator`, `editor-link`) |
| Timeline target references | one `Map.set` per DOM event row, at most buffer-size entries |
| Owner ids | one parent walk per DI snapshot, no extra eval |

### 14.4 Drift checklist additions (§10)

- [ ] `setOpenResourceHandler` is called only in `src/devtools/devtools.ts`, once, without `urlScheme`.
- [ ] The open-resource handler never logs to the page and falls back to `openResource` (status read) for every link it cannot open in the editor.
- [ ] Every new hook lookup that returns a DOM node or function is used only through `inspect()` or `sourceTextVia`, never serialised.
- [ ] Timeline `WeakRef` entries are deleted with their rows.
- [ ] Every reloading tab uses `<refresh-button>`; toolbar DOM order matches `toolbar-consistency` design D1.

### 14.5 Risks

| Risk | Mitigation / owner |
|---|---|
| The undocumented `columnNumber` changes or goes away | Treated as optional (default 1); unit test with `undefined` |
| Chrome blocks custom-scheme editor URLs opened from the devtools page without a gesture | `devtools-link-handler` spike 1.1; background `tabs.update` path, no new permission |
| Workspace-bound `file:` locations are not forwarded to extensions without file access | Spike 1.2; documented limit; no "Allow access to file URLs" request |
| Users forget clicks now open the editor | Settings hint and user guide name the setting and "Auto" |
| An old registration survives an extension update until DevTools is reopened | User guide note |
| Round 8 item 4 collides with round 7 `plain-words` in the same templates | Build order: `toolbar-consistency` starts after `plain-words` is merged |

## 15. Round 9 decisions (2026-12-05)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 9"; each change's `design.md` under `openspec/changes/<id>/` holds the detail. Principles §1 hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`.** Round 9 starts after round 8 is merged.

| Id | Change | Decision | Why |
|---|---|---|---|
| R9-1 | `recent-updates` | The update highlighter keeps a ring of 20 `{ t, binding }` per counted component, only while enabled, dropped with the counts. Text is built on request (`getRecentUpdates`) with the shared `unparseExpression`; `update-counts` adds `last` per reported id. No values. | The `updateTarget` gate already sees the binding; storing the reference and unparsing lazily keeps the hot path to one push. |
| R9-2 | `pending-activations` | The existing `Controller.activate` wrapper also tracks thenable activations in `Map<controller, start>` behind `gate.pending` (on with streaming). One timer exists only while the map is not empty and emits `activations-pending` (≥ 500 ms) and `activation-settled`. The tree snapshot adds `pendingSince`, `pending` (state bit, untracked) and `branch` for `promise` controllers. | Reuses the one lifecycle patch; no polling of the tree; bounded events (≤ 2/s). |
| R9-3 | `console-interop` | The hook defines `inspectAurelia` (ownership rule as `$auN`) and posts an `inspect-request` batch at once, outside the stream gate. The content script relays it as any batch; the **devtools page** calls `panel.show()` and sends `OpenPanelMessage { componentId, frameUrl }`, keeping it for the first `onShown` when the panel window does not exist. `logExpression` = evaluate + `pageLog`. | Only the devtools page owns the panel object; the existing relay and open-panel paths carry it without a new channel. |
| R9-4 | `action-origins` | Opt-in pref `recordOrigins` -> `setOriginCapture(on)`; the dispatch wrapper and publish tap take `new Error().stack` (hook frames removed, 20 lines) only while on; the extension's own Dispatch and Publish are marked `origin` instead. Shown with the round 7 `<stack-trace>`. | A synchronous stack names the caller; it costs on every dispatch and publish, so it was off by default until round 95 (user decision after the measurement). |
| R9-5 | `navigation-recovery` | `openInEditor` returns `choices` for several name matches and `openFileInEditor(choice)` opens one; the inspector's `selectParent` is a shell callback (panel: Components tab; pane: hook `getConnectedAncestor` through `inspect()`); `OpenPanelMessage.focus = 'frame'`. | Each dead end reuses an existing path (editor URL, `selectParent`, `inspect()`, open-panel). |
| R9-6 | `readable-labels` | Badge words in `BADGE_WORDS`; empty `versionLabel` when unknown with a separate announcement getter; header labels by container query at 560 px (panel only); Store Ctrl+K removed with its `shortcuts.ts` row. | UI-only; the shortcuts sync test keeps docs and code equal. |

### 15.1 Contract additions (`src/shared/types.ts`)

```ts
// --- recent-updates
export interface RecentUpdate { t: number; target: string; expression: string }
// UpdateCountsPayload gains: last?: Record<string, { target: string; expression: string }>
// --- pending-activations
// ComponentNode gains: pendingSince?: number; pending?: true; branch?: 'pending' | 'resolved' | 'rejected'
export interface ActivationsPendingPayload { items: { componentId: string; since: number }[] }
export interface ActivationSettledPayload { componentId: string; after: number }
// HookEvent kinds gain: 'activations-pending' | 'activation-settled' | 'inspect-request'
// --- console-interop
// OpenPanelMessage gains: frameUrl?: string | null
// --- action-origins
// StoreActionRecord gains: stack?: string; origin?: 'store-tab'
// MessageLogEntry gains: stack?: string; origin?: 'messaging-tab'
// --- navigation-recovery
export interface EditorFileChoice { path: string; absolute: string }
// EditorOpenResult gains: choices?: EditorFileChoice[]; OpenPanelMessage gains: focus?: 'frame'
```

### 15.2 Hook methods (additions to §4.1)

| Feature | Methods |
|---|---|
| recent-updates | `getRecentUpdates(componentId): RecentUpdate[] \| HookCallError` |
| pending-activations | none (events and snapshot fields) |
| console-interop | `logExpression(componentKey, expression): { ok: true } \| HookCallError`; page global `inspectAurelia(target): string` |
| action-origins | `setOriginCapture(on): true` |
| navigation-recovery | `getConnectedAncestor(componentKey): Node \| HookCallError` |
| readable-labels | none |

### 15.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Recent updates | one push per update while Flash is on; ≤ 20 entries per counted component; update-highlighting timing within 10 % |
| Pending activations | one `Map.set`/`delete` per async activation while a surface is shown or, after an agent's first tool call, until DevTools closes; ≤ 2 events/s; no timer while nothing is pending |
| Origins | off: one flag check; on: ≤ 0.05 ms per dispatch or publish, ≤ 2 KB per record inside existing ring caps; measured in [record-origins-cost.md](record-origins-cost.md) |
| `inspectAurelia` | one message per call; nothing runs before a call |

### 15.4 Drift checklist additions (§10)

- [ ] `inspectAurelia` and `$auN` never replace a page's own globals.
- [ ] `inspect-request` (a user's Console call) and `agents-wanted`, `agents-ask`, `agents-reload`, `agents-recorded`, `agents-leak-next` and `agents-leak-finish` (an agent's tool calls) are the only events posted outside the stream gate.
- [ ] `agents-wanted` has no payload, and the devtools page reads nothing from it but its kind: any page can forge it, and all it gets is `build/hook-agents.js`, once per document, and the proven Aurelia versions. `agents-reload` has none either: the devtools page reloads with its own fixed configuration (`RecordOnStart` with `profile` and `agent`). After `agents-recorded` it reads `getAgentRecording()` (at most 2 million characters), keeps it in memory only and hands it back with `provideAgentRecording()` to a document of the same origin, before the judgement script.
- [ ] `agents-ask` names what an agent waits for, at most 5 s: `plugins` (the devtools page evaluates `build/hook-plugins.js`) or `aui-<n>` (it looks for the class of that component and answers file and line through `provideAnswer()`); any other payload is ignored. The class text comes from the page, so scripts, source maps and originals are read only from the page's own origin.
- [ ] No stack is taken while `recordOrigins` is off or the log is paused; no update ring entry while Flash is off.
- [ ] Recent updates never read or send values.
- [ ] `panel.show()` is called only from `src/devtools/devtools.ts`.

### 15.5 Risks

| Risk | Mitigation / owner |
|---|---|
| Aurelia 2 `promise` branch field names differ between versions | `pending-activations` spike 1.1; no badge instead of an error |
| A binding kept alive by the recent-updates ring | Bounded (20 per component), dropped with the counts and on tree removal |
| A page defines `inspectAurelia` | Kept; user guide note |
| Async dispatch stacks end at a microtask | Documented; no async stitching |
| Round 9 edits files round 8 changes | Round 9 starts after round 8 is merged; each item names the round 8 change it follows |

## 16. Round 10 decisions (2026-12-06)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 10"; each change's `design.md` under `openspec/changes/<id>/` holds the detail. Sources: `ux-walkthrough-round-10.md` (W<n>) and `ux-heuristics-round-10.md` (H<n>). Principles §1 hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no new hook method, no new insight feature.** The theme follows DevTools; there is no theme setting.

Round rule (binding for every item): **a control that cannot act on this page is hidden, not disabled** when the reason is permanent for the page (Aurelia version, no plugin, nothing detected). A control that is only temporarily unavailable (nothing recorded yet, a stale component, an editor not set) stays in place, disabled or with its next step, so toolbars do not jump. **Every action has a visible control with words**; modifier-clicks, double-clicks and single keys stay as accelerators only. **One place per action, one name per thing.**

| Id | Change | Decision | Why |
|---|---|---|---|
| R10-1 | `detection-states` | `DetectionStatus.update` restarts the 300 ms checking delay whenever the state goes back to `checking`. The devtools page runs its existing detection check again after every `onNavigated`, once the page is `complete` plus 1 s, and writes `not-found` when no app is there; a later start still flips to `detected`. Pick shows only while detected. The pane clears the inspector when the selected element has no component and notes which component contains a non-host element. The pane's early events note goes. | W1 is a bug (blank screens forever); W2 shows a stale component; both cost the most thinking. No new channel: the same eval and the same `inspect()` path. |
| R10-2 | `quiet-shell` | Profiler is not in the tab list on Aurelia 1; Plugins only while a plugin panel exists. Tabs that do not fit go into one "»" More tabs menu (ResizeObserver on the tab bar), which replaces the below-400 px dropdown; the active tab always stays visible. The hover-highlight toggle (panel) and follow-selection toggle (pane) leave the toolbars; Settings and Alt+H keep them; the pane shows a "Follow again" strip only while following is off. Settings: shortcuts become their own view, the timeline buffer moves into General, placeholder and link-handling hints go, no horizontal scroll at 200 px. | W4, W6, W14, H10, H11. Removes three icons and two dead-end tabs; one overflow mechanism instead of two. |
| R10-3 | `toolbar-words` | Record reads "Stop" while recording (Timeline, Profiler). Every Clear shows the word "Clear"; Messaging Pause is a "Pause" / "Resume" text toggle. Timeline layer chips show a check mark when on and use the row names; the Event bus layer is renamed Messages (tag `MSG`, layer id unchanged); Aurelia 1 hides the chips it never records. The `shown/buffer` count goes; a one-line notice appears only when events were dropped. Store: Reset and Shift+R are removed (`storeReset` stays in the hook, unused by the UI), Hide matching is removed, the picker shows only with two or more stores. Framework chips become one checkbox "Include Aurelia's own messages", off by default. | W3, W5, W7, W11, W13, W16, H5, H13. Removes a destructive one-key action and two inverted toggles. |
| R10-4 | `visible-row-actions` | Property rows: a single click on an editable value edits it (double-click and Enter still work); the Watch, Break and Log icons are replaced by one "More actions" `⋯` row button with a menu ("Edit value", "Log to console", "Log changes to console", "Pause when it changes"); active watches show text badges. W and B keys stay. Stack frames get a visible "Editor" button next to the Sources link. The Router detail gets "Use in Navigate"; Shift+Enter in the route tree goes. | H1, H6. The core editing promise was double-click only; two hidden gestures become buttons. |
| R10-5 | `inspector-tidy` | Header: three text buttons "Elements", "Sources", "Editor" in both surfaces (into `⋯` below 260 px); the `⋯` menu holds only "Scroll into view", "Log to console", "Copy as JSON", "Show in Services". Aurelia 1 hides Sources and Editor. Sections: Errors first, then state sections, then one collapsed "Internals" group (Controller, Lifecycle hooks, Computed, Reactivity, Dependency injection, Definition, Template), Evaluate last. Lifecycle hooks lists only implemented hooks. The DI "Available services" list and its footer button go. Console line "In the Console: $auN". Evaluate has one button. The polling notice goes. "Recent updates" becomes "Updates", hidden while tracking is off and on Aurelia 1. | W9, W17, H2, H7, H8, H14. Template-level; no snapshot or hook change. |
| R10-6 | `one-name-per-thing` | One copy change for the rest: "Track updates" (setting, toolbar, announcements); "Subscribers" and "Received by" everywhere in Messaging; tree badges lose "template" and use "no host element", "shadow DOM", "2 items", "activating 2.3 s"; "Pending only" shows only while something is activating; Services table headers and plain counts; Router "Check match", no `aui-N` in values, full paths always; the empty and loading states of H9. Screenshot pass for the round. | W8, W10, W12, H3, H4, H9, H12, H15. Words only, plus two removed toggles. |

### 16.1 Contract additions (`src/shared/types.ts`)

None. `TimelineLayer` keeps the id `event-bus`; only its label and tag change. `storeReset` stays in the hook contract for plugins and older panels, unused by the UI.

### 16.2 Hook methods (additions to §4.1)

None. R10-1 reuses the devtools page's detection eval; R10-4 reuses `setWatch`/`setBreak`, `logValue` and the editor opener.

### 16.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Detection after navigation | one detection eval per navigation plus at most one `readyState` poll every 250 ms for at most 10 s |
| Tab overflow | one ResizeObserver on the tab bar; layout read only on resize or tab-list change |

### 16.4 Drift checklist additions (§10)

- [ ] No control is shown that cannot work on this page for a permanent reason (version, no plugin, not detected).
- [ ] No action is reachable only by double-click, a modifier-click or a single key.
- [ ] Every Clear, Pause and Record button shows its word.
- [ ] New copy uses the round 10 glossary rows in `design-constraints.md` §10.
- [ ] No new hook method, permission or dependency in a round 10 change.

### 16.5 Risks

| Risk | Mitigation / owner |
|---|---|
| e2e selectors on removed controls (hover toggle, follow toggle, Reset, Hide matching, chips, `0/500`, header icons) | Each change updates its own e2e specs; the round ends with a full e2e run |
| Single click to edit fights with row selection and expansion | Only editable primitive values start editing on click; the key, the row gap and object values keep select and expand (R10-4 unit tests) |
| "»" overflow measuring causes layout loops | Measure in a ResizeObserver callback, write in the next frame; unit test with a stubbed width, e2e at 360, 554 and 1200 px |
| Detection after navigation marks a slow app as not found | `not-found` is not final: the late-start path still flips to `detected` (existing requirement "Late-starting apps are detected without reload") |
| Users who relied on Store Reset | Selecting `@init` and Jump to state does the same; user guide says so |

## 17. Round 11 decisions (2026-12-06)

Owner: Architect with the Project Owner and the UX designer. Binding for the seven changes of roadmap "Next: round 11"; each change's `design.md` under `openspec/changes/<id>/` holds the detail. Source: `profiler-rethink.md` (commit 092ff68) and the spikes S1-S5 below. The user answered its ASK USER list with the defaults on 2026-12-06. Principles §1 and the round 10 rule (§16: hidden when it can never work on this page, visible words for every action, one place per action, one name per thing) hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no pre-hook change (156 bytes left).** The theme follows DevTools.

Round rules (binding for every item):
- **Wrap only while on.** Every new wrapper (view-model hooks, `TemplateCompiler.compile`, `Rendering.render`, `fetch`, XHR, `HttpClient.fetch`, `EventTarget.prototype.addEventListener` for window/document, `setInterval`, signal listeners) is installed at Record or Start and restored at Stop or the end of a check, only where the property still holds our wrapper; otherwise it stays in place as a pass-through behind one flag check. Restore never removes someone else's wrapper.
- **No strong references** to page objects outside a recording's snapshot: leak tracking holds `WeakRef`s only.
- **Honest words.** Attribution that is a guess says "probably"; a number Chrome did not measure is not shown.
- **Aurelia 1** gets round 12 for the waterfall, requests, component counts and the leak check; its controls are hidden, not disabled (§16 rule).

| Id | Change | Decision | Why |
|---|---|---|---|
| R11-0 | `round-10-leftovers` | Round 10 QA defects: on Aurelia 1 "Clear counts" and the Track updates setting are hidden (Alt+U announces "Track updates needs Aurelia 2"); every detail-area source link is a text button "Open in Sources" / "Open in editor" (Services, Router, Profiler, Timeline, inspector Errors), the inspector header and stack frames keep the short "Sources" / "Editor"; Services says "created" / "not created yet" everywhere (header "Created" stays); the Timeline Event section shows the type word and "Subscribers: <n>", never the layer id; the `.*` toggle reads "Regex", the refresh icon "Refresh", the new-rows button "Show <n> new"; Record, Stop and Clear keep their words below 480 px (the toolbar wraps); the row `⋯` menu opens with Enter, Space, Shift+F10 and the ContextMenu key and returns focus on Escape; the Profiler v1 notice uses "messages" and "Show in Timeline"; round 10 status lines in `roadmap.md`. | Open defects of the round 10 QA pass; the round 11 Profiler copy builds on the same words. |
| R11-1 | `profiler-activities` | Activities replace frames (§17.6 S5): an activity opens at the first record after idle and closes when no span waits, no request it started is in flight, and 100 ms passed without a record; cut at 30 s. View-model hook spans (lifecycle and router hooks) by lazily wrapping `methodOwner(viewModel, hook)` in the `activate` wrapper while recording; template compile spans from `TemplateCompiler.prototype.compile` (cache misses only, S4), render spans from `Rendering.prototype.render` for custom elements; navigation spans from the existing publish tap; an owner stack pushed and popped by every wrapper; snapshot version 3 with `timeOrigin`; `lifecycleHookSource` unwraps our wrappers and accepts router hook names. | The waterfall's data. S4 proved the prototype wrap, restore and unwrap need. |
| R11-2 | `profiler-requests` | While recording: wrappers on `window.fetch`, `XMLHttpRequest.prototype.open/send` and, when the class is registered, `HttpClient.prototype.fetch` (class found as the resolver key through `findResolver(container, 'HttpClient')`, never resolved); `by` from the owner stack (`in`), else `probably` when exactly one hook was waiting, else none; a `PerformanceObserver({ type: 'resource' })` joins timing. Requests started outside any activity and not by a hook do not open an activity; they are listed once as "Other requests (<n>)". | S3 and S5. Polling must not flood the Activities list. |
| R11-3 | `profiler-waterfall` | The panel replaces the frame strip and Flame graph with an Activities list and a Waterfall tree (typed rows, own time solid, waiting hatched, legend toggles with words, Zoom in / Zoom out / Fit, 1,000-row cap with "Show 500 more"); Ranked stays with "Own time", "Waiting", "Requests"; colours `--wf-*` in `tokens.css` (light and dark); longest activity selected after Stop; below 480 px the list stacks above the waterfall. | User answers 1, 6 and 7. |
| R11-4 | `profiler-timeline-links` | The Timeline Lifecycle layer is removed (chip, row kind, setting value ignored on load); the Performance track keeps its Components track. Profiler activity and navigation rows get "Show in Timeline"; Timeline rows inside the shown profile get "Show in Profiler"; the Profiler gets "Reload and profile" through the existing record-on-start injection with `{ profile: true }`. | User answer 2. One surface per question: the Timeline says what happened, the Profiler where the time went. |
| R11-5 | `memory-counts` | A Memory tab after the Profiler: "Take snapshot" adds a column of exact counts (Components on the page, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes in the app, Window and document listeners) with a "Change" column; "Page memory" only when `crossOriginIsolated` (`performance.measureUserAgentSpecificMemory`), never `performance.memory`; listener counts come from `getEventListeners` passed in by the eval string and leave out the extension's own listeners. Aurelia 1 shows the DOM, listener and page memory rows and one line "Component counts and the leak check need Aurelia 2." | User answers 3 and 5; S2. |
| R11-6 | `leak-check` | "Check for leaks" three-step guide in the Memory tab (Start, Next, Check); while armed the hook keeps `WeakRef(controller)` and `WeakRef(host)` per deactivated custom element and attributes window/document listeners, intervals, message subscriptions and signal listeners to the running hook through the owner stack; Check runs a full garbage collection with `queryObjects` from the eval string (S1) and reports removed components still in memory, their reasons, the growth between round trips, and "Kept for reuse by Aurelia" (deactivated, not disposed). "Collect garbage" ships with the title "Runs a full garbage collection. It may print an empty list in the Console." Hidden on Aurelia 1. | User answer 4; S1. |

### 17.1 Contract additions (`src/shared/types.ts`)

```ts
export type WaterfallKind = 'navigation' | 'activate' | 'deactivate' | 'hook' | 'router-hook' | 'compile' | 'render' | 'request' | 'update';
export interface RequestInfo { method: string; url: string; status?: number; failed?: true; by?: { spanId: number; how: 'in' | 'probably' }; via: 'fetch' | 'xhr' | 'http-client'; timing?: RequestTiming | 'hidden'; endsAt: 'response-end' | 'headers' }
export interface RequestTiming { connect: number; waitingForServer: number; download: number }
export interface WaterfallSpan { id: number; parent: number | null; kind: WaterfallKind; label: string; componentId?: string; name?: string; start: number; end: number; waiting?: number; count?: number; request?: RequestInfo; error?: string }
export interface Activity { index: number; start: number; end: number; trigger: { kind: 'navigation' | 'event' | 'activation' | 'updates'; text: string }; spans: WaterfallSpan[]; cut?: true }
export interface ProfileSnapshotV3 { version: 3; timeOrigin: number; startedAt: number; stoppedAt: number; truncated: false | 'activities' | 'spans'; activities: Activity[]; otherRequests: WaterfallSpan[] }
export interface ProfilingStatus { recording: boolean; activities: number; spans: number; truncated: false | 'activities' | 'spans' }

export interface MemoryCounts { takenAt: number; components: number | null; views: number | null; bindings: number | null; messageSubscribers: number | null; signalSubscribers: number | null; domNodes: number; listeners: number | null; pageMemory: { state: 'not-isolated' } | { state: 'measuring' } | { state: 'measured'; bytes: number } | { state: 'failed'; error: string } }

export type LeakStep = 'idle' | 'first-trip' | 'second-trip' | 'checking' | 'done';
export type LeakReason =
  | { kind: 'listener'; target: 'window' | 'document'; type: string; addedIn?: string }
  | { kind: 'subscription'; channel: string; addedIn?: string }
  | { kind: 'interval'; addedIn?: string }
  | { kind: 'signal'; signal: string; addedIn?: string }
  | { kind: 'bindings'; count: number }
  | { kind: 'none' };
export interface LeakReport { gc: 'full' | 'none'; leaked: Array<{ name: string; count: number; removedAgo: number; componentIds: string[]; reasons: LeakReason[] }>; kept: Array<{ name: string; count: number }>; growth: Array<{ measure: keyof MemoryCounts; before: number; after: number }> }
```

`ProfileSpan`, `ProfileFrame`, `ProfileUpdate` and snapshot version 2 are deleted with R11-3 (the panel is the only reader). `TimelineLayer` loses `lifecycle` in R11-4; stored settings that still contain it load without error and drop it.

### 17.2 Hook methods (additions to §4.1)

| Method | Item | Returns |
|---|---|---|
| `startProfiling()`, `stopProfiling()`, `getProfilingStatus()` | R11-1 | unchanged names; `stopProfiling` returns `ProfileSnapshotV3`, status counts activities |
| `getMemoryCounts(listeners?: { window: object; document: object })` | R11-5 | `MemoryCounts`; the eval string passes `getEventListeners(window)` and `getEventListeners(document)` when the Command Line API is there |
| `measurePageMemory()` | R11-5 | `{ state }`; the result is read with the next `getMemoryCounts` (`inspectedWindow.eval` does not await promises) |
| `startLeakCheck()`, `nextLeakCheck()`, `finishLeakCheck(gc: boolean)`, `cancelLeakCheck()`, `getLeakCheckStatus()` | R11-6 | `{ step }` or `LeakReport`; the eval string runs `queryObjects(function AureliaDevtoolsGc() {})` before `finishLeakCheck(true)`, or passes `false` when `queryObjects` is missing |
| `startCreations()`, `stopCreations()`, `getCreations(full?: boolean)` | R51-8 | In `build/hook-plugins.js` since round 94, so missing until the first start. `CreationRecording`; start patches the creation points (Aurelia 2 `Controller.$el`/`$attr`/`$view`, `addBinding`, the subscriber record `add`, `EventAggregator.subscribe`; Aurelia 1 `HtmlBehaviorResource.create`, `ViewFactory.create` with its view's bindings, the observers' `addSubscriber`, `subscribe`), stop restores them; `getCreations(false)` leaves the stacks out for the 1 s poll |

Collect garbage is not a hook method: it is the same `queryObjects` eval string on its own. Reload and profile reuses `RECORD_ON_START_KEY` with `{ profile: true }`.

### 17.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Profiling off | one flag check per already-wrapped call; no view-model, request, listener or interval wrapper installed |
| Recording, per hook call | at most 2 `now()` reads, 1 allocation, 1 owner-stack push and pop |
| Recording, per request | 1 record and 1 Resource Timing entry; one `PerformanceObserver` while recording |
| Activities | one timer per open activity; 500 activities or 20,000 spans, then stop with `truncated` |
| Snapshot v3 | at most 4 MB, as v2 |
| Waterfall render | at most 1,000 rows drawn before "Show 500 more" |
| Memory snapshot | one tree walk plus two `getEventListeners` calls; at most 50 ms on a 5,000-node page |
| Leak check armed | one `WeakRef` pair per deactivated custom element; one identity check per `addEventListener` call on any target |
| Collect garbage / Check | one full GC per press (S1: 2 ms on the fixture; large heaps take longer, "Collecting garbage and counting…" is shown) |

### 17.4 Drift checklist additions (§10)

- [ ] Every wrapper added in round 11 is restored at Stop or at the end of a check when it is still ours, and is a one-flag pass-through otherwise.
- [ ] `lifecycleHookSource` and every Open in Sources path unwrap profiler wrappers.
- [ ] No strong reference to a component, host or listener outlives a leak check.
- [ ] Attribution that is not certain says "probably"; no heap figure except Chrome's measured page memory.
- [ ] No pre-hook byte added; no `chrome.debugger`, permission or dependency.
- [ ] New copy uses the round 11 glossary rows in `design-constraints.md` §10.

### 17.5 Risks

| Risk | Mitigation / owner |
|---|---|
| Patching user prototypes, `window.fetch` and `EventTarget.prototype` is visible to the app while recording (`fetch.toString()`, identity checks) | Only while recording or checking; restored when still ours; user guide says so |
| `IFetchFn` captures `window.fetch` at its first resolve: when that happens while recording (always with Reload and profile) the app keeps our wrapper after Stop | The wrapper is a pass-through behind one flag; documented; unit test |
| Owner attribution is synchronous only; a request after the first `await` in a hook is "probably" or none | The copy says so; never shown as certain |
| `queryObjects` adds one "Array(0)" line to the Console per GC (S1) | Collect garbage title says so; the leak result footer names Console references as a cause of kept objects |
| Removing the Timeline Lifecycle layer changes a shipped surface | R11-4 migrates settings and updates its e2e; the Profiler links back to the Timeline |
| Polling apps keep an activity open | Requests not started by a hook never keep an activity open (S5); 30 s cut |
| Pages with tens of thousands of nodes make the Memory tree walk slow | Budget 50 ms on 5,000 nodes; "Counting…" state; counts are taken only on "Take snapshot" |

### 17.6 Spike results (2026-12-06)

Run on `feat/aurelia-panel` with Chrome for Testing (Playwright), headless real DevTools through `e2e/helpers/devtools-cdp.ts` for S1, S2, S3-timing and S5, and bun unit tests with `@aurelia/*` 2.0.0-rc.2 for S3-DI and S4. The throwaway specs were deleted.

| # | Result | Consequence |
|---|---|---|
| S1 | **Pass.** `queryObjects` and `getEventListeners` exist in `chrome.devtools.inspectedWindow.eval`. A `WeakRef` to a dropped 100,000-element array still dereferenced after 1.5 s without GC and was `undefined` in the next eval after `queryObjects(function AureliaDevtoolsGc() {})`. The call took 0 ms in the page (2 ms round trip). The Console got one message of type `queryObjectResult` showing `Array(0)`; DevTools stayed on Elements and the drawer stayed closed. `queryObjects` is not visible to page scripts. | Collect garbage ships; the leak result says "after garbage collection". The fallback copy (no GC) is kept for the bridged panel and any DevTools without the Command Line API. |
| S2 | **Pass, with a filter.** `getEventListeners(window)` returns `{ type: [{ listener, useCapture, passive, once, type }] }` and can be passed straight into a hook call from the eval string; scanning every element of the fixture took 2 ms. The result includes the extension's own listeners (window: `error`, `unhandledrejection`, `message`, `aurelia-devtools-*`; document: most of the 7 `au-started` and the `aurelia-composed` listeners) next to the app's. | The hook registers its own listeners through one helper that remembers them in a `WeakSet` and leaves them out; the pre-hook's document listener is the first capture listener of each pre-hook event type (it runs at `document_start`) and is left out too. Counts are shown with a Change column so the extension's constant share never matters to the reader. |
| S3 | **Pass, with a change.** `findResolver(container, 'HttpClient')` finds the registration after the app's first `resolve(IHttpClient)`; its key is the `HttpClient` class, and `registeredInstance(container, 'IHttpClient')` returns the live client without creating one. A prototype wrapper on `HttpClient.prototype.fetch` sees the call with the relative URL; an async request interceptor delayed the real fetch by 31 ms. Resource Timing in Chrome: entries start 0.2-0.3 ms after the `fetch` call and `responseEnd` is 0.3-0.4 ms before the fetch promise settles; same-origin entries have `requestStart > 0`. | The proposal's fixed 50 ms join window is dropped: a `HttpClient` record claims the first unclaimed entry with the same URL (resolved against the client's `baseUrl`) that starts after the call; a `fetch`/XHR record joins within 5 ms. When `IFetchFn` captured our `fetch` wrapper, the inner call merges into the pending `HttpClient` record instead of making a second row. |
| S4 | **Pass, with two changes.** Wrapping `methodOwner(vm, hook)` in the `activate` wrapper saw `Child.binding` (inherited from `Base`) and `Child.attached`; a hook defined as an arrow-function field was not seen. Restore put `Base.prototype.binding` back and kept a hook someone re-wrapped after us. The controller decides which hooks exist with `'binding' in viewModel` (`HooksDefinition`), so wrapping existing functions changes nothing else. `lifecycleHookSource` returned our wrapper. `Rendering.prototype.compile` ran 3 times for 2 definitions (cache hits included) while `TemplateCompiler.prototype.compile` ran once per definition; `Rendering`'s caches are mangled `WeakMap`s in production (`bt`, `kt`). In dev builds `@aurelia/vite-plugin` already wraps `created` and `dispose` on every component prototype for HMR, and HMR makes a new class, which our lazy wrap picks up at its next `activate`. | Compile spans come from `TemplateCompiler.prototype.compile` (found through the `ITemplateCompiler` resolver's instance), so a compile row means a real compile. `lifecycleHookSource` must unwrap (R11-1 acceptance). Arrow-field hooks are documented as part of the activation's own time. |
| S5 | **Pass, with a change.** With a 100 ms quiet time on the v2 fixture: a navigation to `/users/1` was one activity of 1 ms (deactivate, activate, updates), back to Home one of 1 ms, a click plus a fetch one of 4 ms, the `slow-panel` wait one of 440 ms that stayed open while its `binding()` waited. A 1 s poll made one activity per request; a 50 ms poll made one activity that stayed open for as long as polling ran (956 ms of 1 s). | Requests not started by a hook do not open or extend an activity; they go into "Other requests (<n>)". Quiet time stays 100 ms; the 30 s cut stays. |

### 17.7 Implementation notes (R11-1, 2026-12-06)

- View-model hooks are wrapped while recording when a custom element is created (`Controller.$el`, a public static, wrapped at Record and restored at Stop) and when it activates. The `activate` wrapper alone was too late for router hooks: the router calls `canLoad` and `loading` on a new component before its first `activate`, so the first navigation to a route would have had no router hook spans.
- One wrapper helper (`src/hook/vm-hooks.ts`, `createPatches`) installs and restores every R11-1 wrapper; `originalOf` unwraps for `lifecycleHookSource` and the Router tab's route hook sources. A wrapper someone replaced after ours stays as a pass-through behind its own flag.
- An activity opened by a DOM event with no span or update in it is dropped when it closes, so `mousemove` handlers that change nothing make no rows.
- The frame adapter runs in the Profiler tab, not the debug host, so the bridged e2e panel and real DevTools read the same format. An activation with no open parent span (a component an `if` shows after its parent finished) has `parent: null`, so the interim detail line no longer says "parent <name>" for it.

### 17.8 Implementation notes (R11-2, 2026-12-06)

- The request wrappers (`src/hook/requests.ts`) go through the same `createPatches` helper as R11-1, so Stop restores `window.fetch`, `XMLHttpRequest.prototype.open/send` and `HttpClient.prototype.fetch` when still ours, and a captured `fetch` (the fetch client's `IFetchFn`) becomes a pass-through.
- The `HttpClient` class is looked for at Record and again after each `Controller.$el` while recording: apps resolve the client in a component constructor, which runs during the recording before the hook that fetches. The class is the `HttpClient` resolver key, or the class `IHttpClient` aliases to when bundling renamed it; nothing is resolved.
- "Probably" ignores a waiting span that is an ancestor of another waiting span, so an `activate` waiting for its own `binding` is not a second candidate.
- A captured `fetch` call merges into the pending `HttpClient` record for the same URL and moves its join anchor to the real fetch time (5 ms window); without one, the client record takes the first unclaimed entry after its call.

### 17.9 Implementation notes (R11-4, 2026-12-06)

- The Timeline has no `lifecycle` layer. The `activate`/`deactivate` wrapper stays for the Profiler, the Performance track, error capture and pending activations; `configureTimeline` and the stored layer setting drop an unknown `lifecycle` id.
- The record-on-start flag is `{ layers?, bufferSize?, profile? }`. With `profile: true` the hook calls `profiler.start()` at install and `profiler.adopt(controller)` from the startup trap, which installs the compile, render and `Controller.$el` wrappers from the first controller's container. The Timeline starts only when `layers` is set.
- The first activity of a reload is named "app activate": the router starts its first navigation after the root activation, and the activity is opened by the root compile or render. An activity still named "Updates" takes the name of its first activation or navigation.
- Show in Profiler matches a Timeline time to an activity with 1 ms of slack, because the Timeline stamps a row just after the profiler saw the same call. Both tabs use the Timeline clock (`timeOrigin + performance.now()`).

### 17.11 Implementation notes (R11-6, 2026-12-06)

- `src/hook/leaks.ts` is armed only between Start and Check, Cancel or DevTools closing. Through `createPatches` it wraps `Controller.prototype.deactivate` and `dispose`, `Controller.$el`, the view-model hooks (with its own owner stack, separate from the profiler's), the method owners of window and document `addEventListener`/`removeEventListener`, `setInterval`/`clearInterval`, the event aggregator's `subscribe` and the signaler's `addSignalListener`/`removeSignalListener`; the end of the check puts back every wrapper that is still ours.
- Leaked or kept is decided by reachability, not by disposal: `if` with `cache: false` drops the old view without disposing it. A live, inactive record is leaked when it is disposed or no controller of the app reaches it (children and template-controller views, active or not), else kept for reuse.
- The Check eval string runs `queryObjects` and `finishLeakCheck` in one eval; the hook dereferences its weak references only after the collection. After the check the hook keeps, per leaked name, the class and weak references to the view models for Open in Sources and Log to console.
- No permission or dependency was added.

### 17.10 Implementation notes (R11-5, 2026-12-06)

- Every listener the hook adds goes through `listen()` (`src/hook/listen.ts`), which remembers it in a `WeakSet`; a unit test fails when a file in `src/hook` calls `addEventListener` directly. The pre-hook's listener is left out as the first capture listener on `document` of each of its four event types. On the v2 fixture in real DevTools the page has 1 window or document listener of its own.
- Counting uses `registeredInstance` for `IEventAggregator` and `ISignaler`, so nothing is resolved. Message subscribers include the extension's own router tap subscription; it is the same in every snapshot, so Change is not affected.
- The debug host's `getMemoryCounts(measure)` builds one eval string: with `measure` it first calls `measurePageMemory()`, and it passes `getEventListeners(window)` and `(document)` when the Command Line API is there. `hasCommandLineApi()` decides whether Collect garbage is rendered.

## 18. Round 12 decisions (2026-12-06)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 12"; each change's `design.md` holds the detail. Source: the user's feedback after testing round 11 in real Chrome and the investigation below. Principles §1 and the round 10 rule (§16) hold unchanged, with one user override: **binding modes are shown by Aurelia's names toView, fromView, twoWay, oneTime** ("well known and to prefer"), with the direction only in a tooltip. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no pre-hook change.** The theme follows DevTools.

| Id | Change | Decision | Why |
|---|---|---|---|
| R12-1 | `page-changes-and-navigation-rows` | `SidebarDebugHost` treats `chrome.devtools.network.onNavigated` as a page change only when the inspected page's `performance.timeOrigin` differs from the last one read (one `inspectedWindow.eval`; the first read stores it). A same-document URL change calls the new `onInspectedUrlChanged` (no resets). `devtools.ts` makes the same check before `installHooksIfAllowed()` and `locator.clear()`. `TimelineSnapshot` gains `timeOrigin`; the Timeline resets `lastSeq` only when it changes. Router navigation rows get readable titles and, on end, the deepest routed component as `componentId`/`componentName`. | §18.1. One fix in the shared host covers Timeline, Messaging, Store, Components counts and the picker. |
| R12-2 | `editor-open-check` | `openEditorUrl` for http(s) templates: `fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store' })`, read `status`; the JetBrains preset reads `/api/about` on the template's port for the product name and, after a failure, on 63342-63352 for other IDEs. Results: `opened`, `refused` (403/404), `no-answer` (network error or timeout of 3 s). Failure copies the path and says the next step. | §18.2. Today a refused request reports "Opened". |
| R12-3 | `plugins-fixture-switch` | Fixture-only switch (link to `?plugins`/`?plugin`), off by default; real-DevTools e2e reads each plugin's Plugins tab section. | User could not find the hidden parameter. |
| R12-4 | `profiler-detail-and-zoom` | Legend and zoom move into one bar above the waterfall; a "Selected row" region directly under it holds the detail lines and actions; `wheel` with `ctrlKey` or `metaKey` zooms by ×1.25 per 100 px of `deltaY` (pinch gives small deltas, so the factor is `1.25 ** (-deltaY / 100)`), anchored at the pointer's time; `preventDefault` only then (listener `passive: false`). | User points 4 and 5. |
| R12-5 | `data-flow-chains` | Hook `getDataFlow(componentId)` returns per property its own binding (in the parent's controller, found by `binding.target === viewModel`), mode, upstream hops (repeat on the parent's source property while it is itself a bindable of the parent, at most 8 hops), listeners in the component (`<name>Changed`, `propertyChanged`, `@watch` definitions from the component's watch metadata, getters whose observed keys include the property, reusing the round 9 reactivity walk) and downstream hops (bindings in the component's own controller whose AST reads the property and whose target is a child custom element's view model). Replaces `getReactivity`; the Graph view goes. Binding mode numbers come from the runtime's `BindingMode` values (1 oneTime, 2 toView, 4 fromView, 6 twoWay; v1 0 oneTime, 1 toView, 2 twoWay, 3 fromView). | User requirement; the current numbers map is wrong (§18.3). |
| R12-6 | `spacing-scale` | `--space-1`..`--space-5` (2, 4, 8, 12, 16 px) in `tokens.css`; hierarchy rules in `design-constraints.md` §4; a unit test scans the CSS for raw px spacing. | User point 7. |

### 18.1 Timeline duplicates: investigation

- Reproduced the user's sequence in real DevTools with Chrome for Testing 151 (Playwright, headless, three variants: Record only, Record then reload, Reload and record; start at `/old-users`, then About, User 1, Home, About): no duplicates, and the panel's `chrome.devtools.network.onNavigated` listener fired 0 times for router navigations.
- The user runs Chrome 158.0.8127.108. Its DevTools front end (dumped from the installed Chrome over CDP, no extension needed) has `PageDispatcher.navigatedWithinDocument` forwarding to `ResourceTreeModel.navigatedWithinDocument`, which calls `this.target().setInspectedURL(frame.url)` for the main frame. `setInspectedURL` fires `InspectedURLChanged`, which the extension server sends as `network.onNavigated`. In 151 `navigatedWithinDocument` is an empty function. So from Chrome 158 every `history.pushState`/`replaceState` of the router fires `onNavigated`.
- `TimelineTab.onPageNavigated` sets `lastSeq = 0` without clearing `items` (right for a reload, where the new hook numbers from 1) and `catchUp()` reads `getTimeline(0)`: the same hook returns every row again and `append` adds them. Three navigations after the page load row give 1 + 3 + 5 + 7 = 16 Navigation rows for 7 real ones, which matches the user's screenshot (page load row 4 times).
- Same event, other victims in Chrome 158: Messaging clears its log, Store drops its history and re-reads, Components resets update and error counts, the debug host ends a running pick and forgets the selected frame, `devtools.ts` reinstalls the hook (idempotent) and clears the source locator and workspace roots.
- Branded Chrome 158 refuses `--load-extension` (the `DisableLoadExtensionCommandLineSwitch` feature can no longer be turned off), so e2e cannot run on it; the fix is unit-tested with a mocked `onNavigated` and the user confirms in Chrome 158.
- Navigation rows: `recordPublish` titles them with the bare channel kind (`navigation-start`) and sets no component, so the Component column shows "-".

### 18.2 JetBrains Open in editor: investigation

- Code path: `editorUrl` builds `http://localhost:63342/api/file/C:/dev/…/user-card.ts:12:3` (drive letter kept, segments URI-encoded, `:` kept); `openEditorUrl` does `fetch(url, { mode: 'no-cors' })` and returns `true` whatever the answer, so the inspector says "Opened src/components/user-card.ts:12 in JetBrains IDEs" even when the IDE refused.
- On this machine WebStorm 2026.3.0.1 listens on 63342 and RustRover 2026.3.1.1 on 63343 (each IDE takes the next free port from 63342). `GET /api/about` answers 200 without `Origin`/`Referer`, and 404 with `Origin: chrome-extension://…` or with only `Referer: chrome-extension://…` (the 404 response still carries `access-control-allow-origin` for that origin). No `/api/file` request was sent, so no file was opened and no IDE dialog was triggered by that route.
- From the extension panel in CfT 151 a `fetch('http://localhost:63342/api/about')` returned `type: basic`, status 200, in both `cors` and `no-cors` mode: with `host_permissions` for `http://*/*` the response is readable and no rejected origin was sent. Whether Chrome 158 sends a `Referer` for the same request could not be checked (no extension loading in branded Chrome); `referrerPolicy: 'no-referrer'` removes the doubt.
- JetBrains documents the rule: "For security reasons, any request to a page on the built-in server from outside the IDE is by default rejected and a Page 404 is displayed", fixed by the "Allow unsigned requests" checkbox next to "Port" and "Can accept external connections". The page that holds it moved between versions (Build, Execution, Deployment | Debugger | Built-in Server in older IntelliJ-based IDEs; Tools | Web Browsers and Preview in current PhpStorm help), so the copy says "open Settings, search for "Allow unsigned requests"", which works in every version.
- `/api/file/<path>:<line>:<column>` and `/api/file?file=<path>&line=<l>&column=<c>` are both accepted forms; we keep the path form. Port range 63342-63352. Round 45 (`jetbrains-open-fix`): WebStorm 2026.3 (build 263.7307.348) ships no `OpenFileHttpService`; `/api/file` moved into the "IDE Remote Control" plugin, so without it every `/api/file` request is a 404 while `/api/about` answers. About 2xx + file 403/404 is now `no-file-service`, and `openEditorAt` hands `jetbrains://<tool>/navigate/reference?project=<root folder name>&path=<relative path>:<line-1>:<column-1>` to the existing inspected-tab opener (`chrome.tabs.update`, as for vscode:// and zed://; no new permission, no `window.open`). Read offline from the installed jars: `NavigatorWithinProject` parses `path` with `[^:]+` (so only project-relative paths) and builds `LocationInFile(line, column)`, which `MonolithProtocolNavigationProcessorKt.locationToOffset` turns into a 0-based `LogicalPosition`; the tool host comes from `CopyTBXReferenceAction.IDE_TAGS` (WebStorm `web-storm`, PhpStorm `php-storm`, IntelliJ IDEA `idea`, Rider `rd`, DataGrip `dbe`, …; unknown products use `idea`). The IDE finds the project by name among its open projects.

### 18.3 Reactivity: what confuses (read of the UI, user guide and specs)

1. It answers "what reads what", not the user's question "where does this value come from, where does it go, and what runs when it changes".
2. Rows are properties and getters mixed; a bindable has no mark, no mode and no parent.
3. "Reads" and "Used by" are two words for the two directions of the same edge; users read "Used by" as callers.
4. Badges `1 reads`, `2 used by` and the narrow form `1·1` are numbers without meaning on first use.
5. Kind words (`prop`, `attr`, `${}`, `this`, `watch`, `get`) are internal names.
6. `xxxChanged` and `propertyChanged` callbacks are missing entirely; `@watch` shows only as a reader.
7. Nothing crosses the component boundary: no parent binding, no child binding.
8. The Graph (left to right columns by getter depth) needs the legend in the user guide to read; dashed boxes for foreign objects are unexplained in the UI.
9. Two views (List/Graph) with a stored choice and a width rule for one small question.
10. Binding modes are arrows (`←`, `→`, `⇄`) in the Template section, `to-view`/`two-way` in v1 data, and the v2 mode numbers are mapped wrongly (`fromView` (4) shows as twoWay, `twoWay` (6) as default).

### 18.4 Contract additions (`src/shared/types.ts`)

```ts
export interface TimelineSnapshot { /* existing */ timeOrigin: number }
export type BindingModeName = 'oneTime' | 'toView' | 'fromView' | 'twoWay';
export interface DataFlowHop { componentId: string | null; componentName: string; property: string; expression: string; mode: BindingModeName; binding?: string; listeners: string[] }
export interface DataFlowListener { kind: 'changed' | 'property-changed' | 'watch' | 'getter'; label: string; member: string }
export interface DataFlowChain { property: string; bindable: boolean; mode: BindingModeName | null; expression: string | null; from: DataFlowHop[]; reacts: DataFlowListener[]; to: DataFlowHop[]; more?: number }
export interface DataFlowSnapshot { chains: DataFlowChain[]; v1Note?: true }
export type EditorOpenOutcome = { kind: 'opened'; product: string | null } | { kind: 'refused'; product: string | null; status: number } | { kind: 'no-answer'; others: Array<{ port: number; product: string }> };
```

`ReactivityNode`, `ReactivityEntry`, `ReactivitySnapshot` and `getReactivity` are deleted with R12-5 (the inspector is the only reader).

### 18.5 Hook and host methods (additions to §4.1)

| Method | Item | Returns |
|---|---|---|
| `getTimeline(sinceSeq)` | R12-1 | adds `timeOrigin` (`performance.timeOrigin`) |
| `DebugHostConsumer.onInspectedUrlChanged?()` | R12-1 | same-document URL change; no reset |
| `getDataFlow(componentId)` | R12-5 | `DataFlowSnapshot` or `HookCallError`; replaces `getReactivity` |
| `getMemberSource(componentId, member)` | R12-5 | the method or getter function for Open in Sources (`openMemberSource` on the host) |

### 18.6 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Page change check | one `inspectedWindow.eval` per `onNavigated` |
| Editor open | at most 1 `/api/about` + 1 `/api/file` request per press; the port scan (10 `/api/about`, 3 s total) only after a failure |
| `getDataFlow` | one walk of the component's and its parent's bindings plus its direct children; at most 8 upstream hops; at most 50 ms on the fixture's largest component |
| Ctrl+wheel zoom | one redraw per animation frame |

### 18.7 Drift checklist additions (§10)

- [ ] Nothing that clears state runs on a same-document navigation; only a changed `timeOrigin` is a page change.
- [ ] No editor link reports "Opened" without a 2xx answer (http) or a successful `window.open` (other schemes).
- [ ] Binding modes read toView, fromView, twoWay or oneTime wherever they appear; numbers come from the runtime enum.
- [ ] No raw px spacing outside `tokens.css`.
- [ ] No pre-hook byte; no permission, dependency or `chrome.debugger`.

### 18.8 Risks

| Risk | Mitigation / owner |
|---|---|
| The e2e browser (CfT 151) cannot show the Chrome 158 behaviour | Unit tests mock `onNavigated`; the user checks in Chrome 158; when Playwright ships CfT ≥ 158, an e2e asserts no duplicates without mocks |
| `performance.timeOrigin` read fails while the new document is loading | A failed read counts as a page change (today's behaviour) |
| The IDE shows its own "allow?" dialog for an unsigned request on some versions | The fetch waits up to 3 s, then says "no answer"; the copy names the setting either way |
| Upstream chains through repeat scopes or `with` contexts have no single parent property | The hop shows the expression and stops; documented |
| Removing the Graph removes a shipped view | User decision (ASK USER default yes); the list carries the same data |
| Spacing changes shift row heights e2e asserts on | Dense list row heights stay; e2e runs per tab after the pass |

## 19. Round 13 decisions (2026-12-06)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 13"; each change's `design.md` holds the detail. Principles §1, the round 10 rule (§16) and the round 12 mode names (§18) hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no pre-hook change.** Saving a profile uses an `<a download>` with a `blob:` URL and loading uses `<input type="file">`, both plain extension-page features (no `downloads` permission).

| Id | Change | Decision | Why |
|---|---|---|---|
| R13-1 | `round-12-leftovers` | "Show subscribers" is a `text-btn` in the Event section's links line; positioned controls use `--space-*`; the spacing check also reads `top`/`right`/`bottom`/`left` with `.disclosure::before` as the one named exception; the narrow Selected row wraps. | Round 12 QA defects 1, 2, 4. |
| R13-2 | `jetbrains-ide-pick` | `openEditorUrl` reads `/api/about` with the same options as the file request (it already does for the name). File 403/404 and about 2xx: `{ kind: 'missing' }`; file 403/404 and about 403/404: `refused`; otherwise as round 12. `EditorPrefs` gains optional `port` (63342-63352, default 63342), used only by the JetBrains preset. Settings scans with the existing `otherIdes` probe (all 11 ports, 3 s) when the JetBrains preset is shown. | Round 12 QA defect 3 (a 404 for a missing file told the user to enable a setting that was on); backlog round-13 item 2. |
| R13-3 | `aurelia1-navigation-rows` | `timeline.ts` subscribes to the v1 navigation events through `router-v1.ts`'s tap and titles them with the v2 `navigationTitle`; while a v1 navigation is between `processing` and its end, `pushState`/`replaceState`/`popstate` are not recorded. Routed view model from `router.currentInstruction` (deepest `viewPortInstructions[*].controller.viewModel`), its component id through the v1 registry. | Backlog round-13 item 7; one vocabulary for both versions. |
| R13-4 | `aurelia1-profiler` | `profiler.ts` gets a v1 source: `Controller.prototype` of `aurelia-templating` (reached through a live controller's `__proto__`, as `v1.ts` does) for activate/deactivate spans; view-model prototype hooks through the round 11 wrap-and-restore helper; v1 navigation spans from R13-3's tap. The owner stack and request wrappers are reused unchanged. `startProfiling` no longer answers `unsupported` on v1; the panel stops leaving the Profiler out on v1. Legend entries come from the kinds present in the profile. | Backlog round-12 items 1, 2; the user put Aurelia 1 in round 12. |
| R13-5 | `aurelia1-memory-and-leaks` | `memory.ts` and `leaks.ts` take a v1 walker next to the v2 one (records with `version === 1`). Weak tracking from the v1 `Controller.prototype.unbind` wrapper; "kept for reuse" when a bound `If`/`Else` view-model's `view` or the router's cached view holds the component's view; since round 102 (`v1-cached-no-leak`) also while a view factory with `view-cache` holds it and nothing of it is left. The check wraps `ViewFactory.returnViewToCache` and remembers the factories weakly. Owner attribution reuses R13-4's owner stack. | Backlog round-12 item 3. |
| R13-6 | `profile-export-import` | Panel only. File `{ format: 'aurelia-devtools-profile', version: 1, savedAt, page: { url, aureliaVersion }, profile }`; Load accepts `version <= 1` and `profile.version === 3`; at most 20 MB read. A loaded profile is a view state of the Profiler (`source: 'file'`), never sent to the page. | Backlog round-12 item 5; compare is round 14. |

### 19.1 Contract additions (`src/shared/types.ts`)

```ts
export type EditorOpenOutcome = /* round 12 */ | { kind: 'missing'; product: string | null };
export interface EditorPrefs { /* existing */ port?: number }
export interface SavedProfile { format: 'aurelia-devtools-profile'; version: 1; savedAt: string; page: { url: string; aureliaVersion: 1 | 2 | null }; profile: ProfileSnapshotV3 }
```

`MemoryCounts` and `LeakReport` keep their shapes; on Aurelia 1 the component fields become numbers instead of `null`.

### 19.2 Hook methods (changes to §4.1)

| Method | Item | Change |
|---|---|---|
| `startProfiling()` | R13-4 | works on Aurelia 1 |
| `getMemoryCounts()` | R13-5 | counts components, views, bindings, message and signal subscribers on Aurelia 1 |
| `startLeakCheck()` | R13-5 | works on Aurelia 1 |
| `getTimeline(sinceSeq)` | R13-3 | v1 navigation rows with `navigationTitle` words and `componentId` |

### 19.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| IDE scan in Settings | one scan per Settings visit with the JetBrains preset (11 `/api/about`, 3 s total), plus one per "Search again" |
| v1 profiling, off | no wrapper installed; recording: as round 11 per hook call |
| v1 memory counts | one walk of the v1 controller tree; at most 50 ms on the v1 fixture |
| Load a profile | ≤ 20 MB file; parse and show ≤ 500 ms for a 4 MB file |

### 19.4 Drift checklist additions (§10)

- [ ] No editor message tells the user to turn on "Allow unsigned requests" when `/api/about` answered 2xx.
- [ ] Aurelia 1 and 2 navigation rows use the same words.
- [ ] Every v1 prototype patched for profiling or a leak check is restored when it ends (if still ours).
- [ ] A loaded profile never calls the page.
- [ ] No pre-hook byte; no permission, dependency or `chrome.debugger`.

### 19.5 Risks

| Risk | Mitigation / owner |
|---|---|
| A JetBrains IDE answers 404 on `/api/file` for a reason other than a missing file while `/api/about` is 200 | The missing-file message names the path and the project root, which is the next thing to check either way |
| `aurelia-templating`'s `Controller` shape differs across v1 releases (`isBound`, `view`, `behavior`) | Reach it through live instances, check by shape, fall back to "unsupported" for that part; the v1 fixture pins the version used in e2e |
| v1 views cached by `if` or the router counted as leaks | "Kept for reuse" check at Check time; documented in the user guide |
| Downloads from a DevTools extension page blocked by a Chrome policy | Chrome does not tell the page, so Save still announces "Saved <file name>"; the browser's download bar shows the block (no fallback) |
| A loaded profile from another app version has unknown span kinds | Unknown kinds render as "Other" rows; the version check refuses only newer file formats |

## 20. Round 14 decisions (2026-12-06)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 14"; each change's `design.md` holds the detail. Principles §1, the round 10 rule (§16) and the round 12 mode names (§18) hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`.** The pre-hook may change only in R14-2 and only within its current 3940 bytes (user decision 2026-12-06).

| Id | Change | Decision | Why |
|---|---|---|---|
| R14-1 | `round-13-leftovers` | `selectComponent` keeps an unknown id as `pendingSelection`, reads the tree once more, then selects it or announces "This component is no longer on the page."; it returns `true` when accepted. `parseProfileFile` validates activities, spans (depth ≤ 64) and other requests. `EditorPrefs` gains optional `product`; Settings scans 63342-63352 only on switching to the JetBrains preset and on "Search again". | Round 13 QA defects 1, 2, 4; defect 3 is a test change. |
| R14-2 | `quiet-on-other-sites` | One `load` listener on `window` and one 3 s timeout; with no detection and no event aggregator seen, `quiet()` removes the `eventLookup` setter and restores the Redux descriptor. Listeners and the hook global stay (the isolated-world detector ignores its own fallbacks once a pre-hook spoke). Bytes from dropping the `__AURELIA_DEVTOOLS_VERSION__` write, required `win` parameters in `devtools-optout.ts`, one cap constant. Stop rule above 3940 bytes: move to round 15. | Verified side effect on every page; our own spec forbade prototype patches on non-Aurelia pages. |
| R14-3 | `keep-selection-on-reload` | Pure `selection-path.ts`: path of `{ name, nth }` from the app root (plus app index); restore window 5 s after `onPageNavigated` (new document only); exact match first, deepest ancestor when the window ends; memory only, panel only. | Comparison proposal 4. |
| R14-4 | `store-budget-and-pause` | `STATE_BUDGET = 8 MiB` of JSON string length per store, oldest states after row 0 dropped (`stateDropped`); `DIFF_LIMIT = 1 MiB` (`tooLarge`, no diff); hook `configureStoreLog({ recording })`, reset by a new document. | Comparison proposal 2; the Store tap was the one buffer without a byte cap. |
| R14-5 | `deep-editing` | New `src/hook/property-path.ts`: `setPropertyPath`, `addPropertyEntry`, `deletePropertyEntry`; arrays through `splice`/`push` so v1 and v2 array observers fire; Maps, Sets, getter-only and frozen refused. The legacy `updateValues` (hook and host) is removed. Store state stays read-only. | Comparison proposal 5, backlog next #9; nested writes were silent and missed array observers. |
| R14-6 | `slow-interactions` | New `src/hook/interactions.ts`, created and disconnected with profiling: `PerformanceObserver` `event` (`durationThreshold: 200`) and `long-animation-frame`, feature-checked through `supportedEntryTypes`; at most 100 per recording. `ProfileSnapshotV3.interactions` optional; save format stays version 1. Script positions map to line/column through `inspectedWindow.getResources`. | Comparison proposal 6, backlog round-14 #5. |
| R14-7 | `useful-leak-check` | Heap snapshots (CDP, test only) showed two causes of false leaks, both ours: the message log kept raw payloads (v1 router instructions hold the page view-models), and `queryObjects` from an inspected-window eval does not free detached components. Payloads are held through `WeakRef`; Check runs hook `collectLeakGarbage()` (about 400 MB of short-lived arrays, at most 5 calls, stops at 0) before `queryObjects`. New reasons `selected` (`$0`) and `path` (bounded breadth-first search from own `window` data properties and root service instances, depth 8, 20 000 objects, no getters). Log to console logs a `WeakRef`. `MemoryCounts.componentNames` feeds the Memory tab summary line. No `chrome.debugger`, no new permission. | User feedback on the Memory tab (2026-12-06). |

### 20.1 Contract additions (`src/shared/types.ts`)

```ts
export interface EditorPrefs { /* round 13 */ product?: string }
export interface StoreActionRecord { /* existing */ stateDropped?: true; tooLarge?: true }
export interface SlowInteraction { type: string; target: string; componentId?: string; componentName?: string; start: number; duration: number; inputDelay: number; processing: number; presentation: number; script?: { name: string; url: string; charPosition: number; duration: number } }
export interface ProfileSnapshotV3 { /* existing */ interactions?: SlowInteraction[] }
export type PropertyPath = ConsolePathSegment[];
```

### 20.2 Hook methods (changes to §4.1)

| Method | Item | Change |
|---|---|---|
| `setPropertyPath(componentId, path, value)` | R14-5 | new; `{ ok: true } \| HookCallError` |
| `addPropertyEntry(componentId, path, key, value)` | R14-5 | new |
| `deletePropertyEntry(componentId, path)` | R14-5 | new |
| `updateValues(info, property)` | R14-5 | removed |
| `configureStoreLog({ recording })` | R14-4 | new |
| `stopProfiling()` | R14-6 | snapshot may hold `interactions` |
| `collectLeakGarbage()` | R14-7 | new; number of removed components still reported |
| `finishLeakCheck(gc, listeners, selected?)` | R14-7 | third argument `$0` |

### 20.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Pre-hook | ≤ 3940 bytes built (was 4096); on a page without Aurelia: one `load` listener and one 3 s timeout, then no prototype patch and no Redux accessor |
| IDE scan in Settings | none on open; one scan (11 `/api/about`, 3 s) per switch to JetBrains or "Search again" |
| Store kept states | ≤ 8 MiB of JSON per store; no diff above 1 MiB per state; paused: no copy |
| Selection restore | one path in memory; work only for 5 s after a new document |
| Slow interactions | observers only while recording; ≤ 100 interactions per profile |

### 20.4 Drift checklist additions (§10)

- [x] `dist/build/prehook.js` ≤ 3940 bytes (3939); no `Object.prototype` patch and no Redux accessor of ours on a plain page 3 s after load.
- [ ] No component edit path assigns an array item by index.
- [ ] No IDE port is asked when Settings opens.
- [ ] Every Store record keeps its action even when its state is dropped.
- [ ] No permission, dependency or `chrome.debugger`.

### 20.5 Risks

| Risk | Mitigation / owner |
|---|---|
| An Aurelia app that starts more than 3 s after `load` without an event aggregator loses Store time travel and startup "Subscribed at" | documented as a known limitation; R14-2 keeps everything once an aggregator exists; round 15 `compat-checks` adds a late-start case |
| Event Timing not reported for automated clicks in headless Chrome | logic unit-tested with a fake observer; the e2e moves into real DevTools if needed |
| Deleting an observed object key leaves Aurelia's observer in place | user guide says bindings show `undefined` on their next read |
| Selection restore picks a different item of a reordered list | the inspector header always names the selected component |
| A future Chrome drops `long-animation-frame` | feature check; the Longest script line is left out |

## 21. Round 15 decisions (2026-12-06)

Owner: Architect with the Project Owner and the UX designer. Binding for the six changes of roadmap "Next: round 15"; each change's `design.md` holds the detail. Principles §1, the round 10 rule (§16) and the round 12 mode names (§18) hold unchanged. **No new manifest permission, no new extension dependency, no `chrome.debugger`. The pre-hook is not touched** (3939 of 3940 bytes; headroom is round 16 `prehook-headroom`). New rule from the code review M1: every page-facing wrapper keeps all of our work inside `try`, calls the page's original exactly once and lets only the original's own throw reach the caller.

| Id | Change | Decision | Why |
|---|---|---|---|
| R15-1 | `round-14-leftovers` | `patchBusOf`: `recordPublish` inside the existing `try`; `v1NavigationEvent` error text through a non-throwing `safeText(output)` with the fallback "Navigation failed". `.services-summary` loses `margin-left: auto`. `property-list` `change()` also re-reads the parent row's own value after Add/Delete. The seven round 14 changes are archived. | Review M1 (user decision "plan fix M1 for round 15"); round 14 QA defect 1 and known limit "stale parent preview". |
| R15-2 | `in-place-switches` | Components toolbar: "Components only" checkbox over `PREF_TREE_HIDE` (checked when all three are on; sets or clears all three), "Expand all" / "Collapse all". Inspector "Updates" section also while Track updates is off (v2): text and "Turn on" through the existing update-highlight toggle. "Record origins" button in place of "Open Settings" calls the existing `recordOrigins` pref path (`setOriginCapture(true)`). "Show it" on the hidden-selection note clears only the Hide flag that hides the selected row. | Round-11 candidates 2 and 3, draft item 4; off-by-default features are found only in Settings. |
| R15-3 | `store-leaf-editing` | Hook `storeEditState(name, path, value)`: current state copied through the existing `copy()`, leaf set, state JSON sent through the connection listener like `storeJumpTo` (`JUMP_TO_STATE`), record `{ type: '@edit', path, value }` pushed even while paused; only primitive leaves of the current record, only with time travel. | Draft item 2; reuses the time-travel path instead of a new write path into store internals. |
| R15-4 | `compare-profiles` | Pure `src/shared/profile-compare.ts`: `compareActivities(before, after)` sums span durations per `component + step` key; activity match by trigger text, else index; ≤ 200 rows by absolute change. "Before" is a loaded file (same `parseProfileFile`), "After" the shown profile. No page call. | Draft item 3, backlog round-14 #1; the last part of round 12's export/import. |
| R15-5 | `aurelia-warnings` | New `src/hook/warnings.ts`: wraps `console.warn` when the hook installs (original called first, our part in `try`), matches `^\[DEV:aurelia\]`, `^AUR\d{4}` and v1 `^WARN \[`, dedups by text (≤ 2000 chars), ≤ 200 distinct per document, restores on opt-out and teardown. Rows are Timeline rows of the new layer `warnings` with `count`; first app frame through the existing stack helper. | Draft item 5; dev builds print warnings only to the Console. |
| R15-6 | `compat-checks` | Separate config `e2e/compat/playwright.config.ts` and fixture folder `e2e/fixtures/aurelia-app-compat` (v2 sources reused, `AURELIA_TAG` installed at run time, lock file git-ignored, port 4177; 4176 is the docs screenshots). Default suite adds: CSP header through the test's route (`script-src 'self'`), tree stress (`?stress`), late start (existing `?delayStart=5000`, after the pre-hook stood down). Evaluate and Log to console map an `EvalError` from `new Function` to `{ error: 'csp' }`. | Draft item 1; "broke after an update" and strict-CSP pages were untested. |

### 21.1 Contract additions (`src/shared/types.ts`)

```ts
export type TimelineLayer = /* existing */ | 'warnings';
export interface TimelineRow { /* existing */ count?: number }
export interface StoreActionRecord { /* existing; action.type '@edit' with path and value */ }
export interface ProfileComparisonRow { component: string; step: string; before: number | null; after: number | null; change: number }
// evaluate and logExpression errors: the string 'csp' for a blocked new Function
```

### 21.2 Hook methods (changes to §4.1)

| Method | Item | Change |
|---|---|---|
| `storeEditState(name, path, value)` | R15-3 | new; `{ ok: true } \| HookCallError` |
| `evaluateInComponentContext(key, expression)`, `logExpression(key, expression)` | R15-6 | an `EvalError` from `new Function` gives `error: 'csp'` (`{ success: false, error }` and `{ error }` as today) |
| `configureTimeline({ layers })` | R15-5 | accepts `warnings` |

### 21.3 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Warnings | ≤ 200 distinct per document, text ≤ 2000 chars; one string test per `console.warn` call; nothing while the hook is not installed |
| Profile comparison | ≤ 200 rows; computed once per activity pair, in the panel |
| Store edit | one state copy and one diff per edit, the same as one action |
| Compat checks | not in the default run; default suite grows by at most 4 specs |

### 21.4 Drift checklist additions (§10)

- [ ] No page-facing wrapper runs our code outside `try` (grep `wrapOnce`, `console.warn`, `publish`).
- [ ] Store state is written only through the time-travel path.
- [ ] `console.warn` is the page's own after opt-out.
- [ ] No permission, dependency or `chrome.debugger`; pre-hook bytes unchanged.

### 21.5 Risks

| Risk | Mitigation / owner |
|---|---|
| An app or another extension wraps `console.warn` after us and drops our wrapper | warnings stop silently; documented; the Timeline chip shows 0 |
| `@edit` on a store whose reducer expects actions only (v1 middleware) | edits go through `JUMP_TO_STATE`, which both stores already accept for Jump; unit and e2e on v1 and v2 |
| `next` Aurelia breaks the fixture build itself | compat run reports it as a result, not a failure of the default suite |
| Matching activities by trigger text picks the wrong pair | the header names both activities; the user can pick another activity |

## 22. Round 16 decisions (2026-12-07)

Owner: Architect with the Project Owner and the UX designer. Binding for the four changes of roadmap "Next: round 16" (item 5 `round-15-leftovers` is decided after round 15 QA); each change's `design.md` holds the detail. Source: the should-fix findings S1-S8 of `code-review-rounds-13-14.md` (user decision "plan the should-fix findings for round 16"). **No new manifest permission, no new extension dependency, no `chrome.debugger`, no new hook method.** No visible text is added; one dead message is removed.

| Id | Change | Decision | Why |
|---|---|---|---|
| R16-1 | `prehook-headroom` | Pre-hook budget is 3840 bytes built (100 bytes under the 3940 rule); the size test asserts 3840, and a change that needs the headroom raises the test only with a user decision. One version source: the hook's `version`, then `__AURELIA_DEVTOOLS_DETECTED_VERSION__`; `__AURELIA_DEVTOOLS_VERSION__` is neither written nor read anywhere. `quiet()` runs at most once. | S1, S8, nit 10. Every pre-hook fix so far had to find bytes first; three globals for one value drift apart. |
| R16-2 | `aurelia1-lookups-and-download` | `v1Roots(records)` in `src/hook/v1.ts` is the only filter for "Aurelia 1 records with a root controller"; `V1_CONTROLLER_HOOKS` in `vm-hooks.ts` is the only list of v1 controller hook names. `downloadJson(name, text)` in `src/panel/download.ts` is the only Blob download in the panel. | S3, S5. Same lookups in four places; the second download copy carried a dead error branch. |
| R16-3 | `deterministic-timers` | Every hook module takes `setTimeout` from its deps (the Timeline joins profiler, tree, updates, stream). Unit tests drive hook timers with a fake clock; e2e waits on a condition (`expect.poll`, `toHaveText`), never a fixed `waitForTimeout`, unless a comment says why no condition exists. | S4, S6; one flake in round 14 QA. |
| R16-4 | `save-page-and-ide-refusal` | The saved profile's `page` is the page where recording started, read in `start()` and `reloadAndProfile()`. The JetBrains "could not find" split stays as it is until the user's manual IDE check is recorded; the change then follows outcome A or B of its `design.md`. | S7, S2. |
| R16-5 | (rounds 17-18) | Aurelia 1 parity target: full parity wherever Aurelia 1 has the concept. Explicitly not: `@watch` dependencies (no v1 counterpart), Activations / Still activating (no v1 controller activation state), `router-direct` (v2 package). New v1 hook logic goes into sibling modules (`src/hook/v1-*.ts` or the existing `v1.ts`, `router-v1.ts`), reached through instances (`controller.view.bindings`, `view.viewFactory`, `behavior.target`), never through module imports of Aurelia 1. Items are drafted in roadmap "Draft: round 17" and "Draft: round 18". | User decision 2026-12-07 "C: full parity" on the question "Aurelia 1 parity target". |

### 22.1 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Pre-hook | ≤ 4096 bytes built (user, 2026-12-20; was ≤ 3840, before that ≤ 3940) |
| Test suite | round 16 full e2e run not slower than round 15's; the four e2e files of `deterministic-timers` pass `--repeat-each=5` |

### 22.2 Drift checklist additions (§10)

- [x] `grep __AURELIA_DEVTOOLS_VERSION__ src` is empty.
- [ ] `grep V1_CONTROLLER src/hook` finds only `vm-hooks.ts`; no `record.version === 1 && record.aurelia?.root` outside `v1.ts`.
- [ ] `grep -n setTimeout src/hook/timeline.ts` finds only `deps.setTimeout`.
- [ ] No new `waitForTimeout` in `e2e/` without a comment that says why.

## 23. Round 17 decisions (2026-12-07)

Owner: Architect with the Project Owner and the UX researcher. Binding for the six changes of roadmap "Next: round 17"; each change's `design.md` holds the detail. Source: `tool-critique-round-17.md`. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no new hook method, no pre-hook bytes.** R16-5 (Aurelia 1 full parity) stands; its rounds move to 18 and 19, except `aurelia1-track-updates` (R17-6).

| Id | Change | Decision | Why |
|---|---|---|---|
| R17-1 | `readable-values` | One `builtinText(value)` in `src/shared/value-preview.ts` is the only place that turns a Date, RegExp, URL or Error into text; `previewValue`, the inspector rows (`setValueOnDebugInfo`), `sanitizeForTransport` and `toJson` all use it. Date, RegExp and URL rows are leaves; an Error row expands to read-only `name`, `message`, `stack`, `cause`. | Critique complaint 2; today four places give four different wrong answers (`Date {}`, `{}`). |
| R17-2 | `big-values-in-groups` | Group size 100, a first level of 10 000 above 10 000 entries, names `[a … b]` (U+2026 with spaces). A group is a registered debug value whose expansion returns only its range; a group row has `type: 'group'` and adds no path segment. The Store State tree uses the same groups and naming (`store-format.ts`), built in the panel. | Critique complaint 1. One expansion call never returns more than 100 item rows (plus a Map or Set's `size` row). |
| R17-3 | `ranked-by-type` | Grouping is a pure function next to `rankActivity` in `src/shared/profile.ts` (key: component name); waiting is the union of the instances' waiting intervals, not their sum. Pref `au-devtools.profiler.group` (boolean). | Critique complaints 4 and 5; summing waiting double-counts parallel waits. |
| R17-4 | `profiles-on-any-page` | The panel may show the Profiler while no app is detected, only with a file loaded from the notice; then the tab bar lists only the Profiler and the toolbar only Load, Compare… and Close profile. No hook call is made for a loaded profile. | Critique complaint 11; round 10 rule: controls that can never work without an app stay hidden. |
| R17-5 | `find-in-state` | Find and sizes are panel-only over the state the Store tab already holds; size is the JSON text length the 1 MB budget uses; at most 200 matches are marked. | Critique complaints 6 and 7; no new page work. |
| R17-6 | `aurelia1-track-updates` | `updates.ts` serves Aurelia 1 with the same shape walk (prototype owning `updateTarget`), counting while `controller.isAttached`; owner lookup for v1 bindings lives in `src/hook/v1.ts` (or a sibling `v1-*.ts`), not in `updates.ts`. The text "Track updates needs Aurelia 2" is removed. | Critique complaint 3; R16-5 parity; sibling-module rule of R16-5. |

### 23.1 Contract additions (`src/shared/types.ts`)

- `Property.groupOf?: 'array' | 'map' | 'set'`: set on group rows (`type: 'group'`); `flattenProperties` passes the parent path through a group and numbers children when `groupOf === 'array'`.
- No other type changes. `UpdateHighlightStatus.status` keeps `'unsupported'` for safety but Aurelia 1 no longer returns it.

### 23.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Inspector expansion | ≤ 100 item rows per `getExpandedDebugValueForId` call (plus `size`) |
| Filter state | ≤ 200 marked matches; the search runs on input with the 150 ms debounce of the other filters |
| Track updates on Aurelia 1 | with the setting off, one flag check per `updateTarget`, as on Aurelia 2 |

### 23.3 Drift checklist additions (§10)

- [ ] `grep -n "Date {}\|RegExp {}" tests` finds no expectation of the old previews.
- [ ] `grep -rn "more\`\|' more'" src/sidebar/store-format.ts` finds no "… <n> more" row.
- [ ] `grep -rn "needs Aurelia 2" src` finds no Track updates text.
- [ ] Group rows never carry `canEdit` or a menu.

## 24. Round 18 decisions (2026-12-07)

Owner: Architect with the Project Owner. Binding for the six changes of roadmap "Next: round 18"; each change's `design.md` holds the detail. Source: the round 18 draft (R16-5 "C: full parity", part 1) and the round 17 Senior Engineer leftovers. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no new hook method, no pre-hook bytes.** New v1 logic lives in `src/hook/v1.ts` or a sibling `v1-*.ts` (R16-5); every page patch keeps our code inside `try` and rethrows the page's error unchanged (§21 M1).

| Id | Change | Decision | Why |
|---|---|---|---|
| R18-1 | `aurelia1-component-source` | One `v1ComponentType(controller)` in `v1.ts` (`behavior.target`, else `viewModel.constructor` unless `Object`) is the only v1 class lookup; `getComponentType`, `definitionInfo.hasType` and the Router (R18-3) use it. The inspector's open actions no longer check the version. | Parity; `behavior.target` is set by `HtmlBehaviorResource.initialize` (`aurelia-templating.js:2966`) for elements and attributes. |
| R18-2 | `aurelia1-inspector-di` | The enhanced DI snapshot gets a v1 path (`version: 1`) that reads `inject` (array or static function) and `_resolvers` along `parent`, and never calls `container.get`. `findContainerId` walks the DOM on v1 (as `collectV1`), because v1 controllers have no `parent`. Reason `v1` is removed. | Parity; on v1 `findContainerId` answered `root:0` for every component; reading must not create a transient. |
| R18-3 | `aurelia1-router-hooks` | `buildV1Snapshot` lists pipeline steps on the root `/` (`source: 'pipeline'`) and the active view-model's `canActivate`, `activate`, `canDeactivate`, `deactivate` on the active route; other routes keep `hooks: null`. The hook never loads a route module. `getRouteSource` serves v1. | Parity; Aurelia 1 keeps only the active route's component (ASK USER default). |
| R18-4 | `aurelia1-lifecycle-errors` | The v1 branch of `ensurePatches` (`timeline.ts`) wraps `bind`, `attached`, `detached`, `unbind` of the v1 `Controller.prototype` once, whatever the layers, and feeds `deps.onError` for custom elements; `onError` names components with `componentName`. | Parity with the v2 `lifecycle` error source; one wrap round 19 `aurelia1-performance-track` can reuse. |
| R18-5 | `aurelia1-events-layer` | The listener prototype is found by shape among the bindings of `createV1BindingOwners().index` (`v1-bindings.ts`, round 17) and its `handleEvent` is wrapped once (`aurelia-binding.js:5249`); `callSource` is not wrapped. `V1_LAYERS` is removed from hook and panel; `profiler.event` runs on v1. | Parity; every dispatch path (direct, delegate, capture) reaches `handleEvent`, so a handler counts once. |
| R18-6 | `round-17-leftovers` | Show instances filters by exact name while the field holds that name; a key-matching Find in state row keeps all its children (non-matching ones collapsed). Leftover (a), the eager State build, stays a `shortcut:` and a backlog candidate. | Round 17 output against its own specs; (a) is 70 ms at 50k items, under the response budget. |

### 24.1 Contract additions (`src/shared/types.ts`)

- `EnhancedDISnapshot.version: 1 | 2`; `DIUnavailableReason` loses `'v1'`.
- `RouteHookName` adds `'canActivate' | 'activate' | 'canDeactivate' | 'deactivate' | 'authorize' | 'preActivate' | 'preRender' | 'postRender'`; `RouteHookInfo.source` adds `'pipeline'`. `RouterSnapshot.version: 1` no longer means "no hooks".

### 24.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| v1 lifecycle wrap | one `try` per `bind`/`attached`/`detached`/`unbind`; nothing else when nothing throws |
| v1 Events layer | while off, one flag check per `handleEvent`, as on v2 |
| v1 DI snapshot | no `container.get`, no instance created |

### 24.3 Drift checklist additions (§10)

- [ ] `grep -rn "Not available for Aurelia 1\|Not supported in Aurelia 1" src` finds nothing.
- [ ] `grep -n "V1_LAYERS" src` finds nothing.
- [ ] `grep -n "aureliaVersion !== 1" src/sidebar/components/inspector-view.ts` finds no open-action or container check.
- [ ] The v1 DI path has no `container.get` (unit spy).

## 25. Round 19 decisions (2026-12-07)

Owner: Architect with the Project Owner. Binding for the changes of roadmap "Next: round 19"; each change's `design.md` holds the detail. Source: the round 19 draft (R16-5 "C: full parity", part 2), `backlog.md` "round-19 candidates" 1, and the slot for the round 18 QA report. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no new hook method, no pre-hook bytes.** New v1 logic lives in `src/hook/v1.ts` or a sibling `v1-*.ts` (R16-5); every page patch keeps our code inside `try` and rethrows the page's error unchanged (§21 M1). Items 1 and 3 extend wraps that round 18 adds (R18-4, R18-5); item 5 follows R18-2.

| Id | Change | Decision | Why |
|---|---|---|---|
| R19-1 | `aurelia1-profiler-rows` | Profiling on v1 wraps the v1 `updateTarget` prototypes (round 17 index) and `ownerComponent` answers the `holderOf` owner. While recording, `wrapV1` also wraps `ViewCompiler.prototype.compile` (outermost call, named from `resources.viewUrl`) and names `render` spans by marking `elementName` in `HtmlBehaviorResource.prototype.create` and timing `ViewFactory.prototype.create` under the mark; restored on stop. Template-controller views give no row. | Parity; `ViewFactory.create` alone gets no element for routed components (`aurelia-templating.js:3789`), and timing it rather than `HtmlBehaviorResource.create` keeps "rendered" free of the view-model constructor, as on v2. |
| R19-2 | `aurelia1-tree-rows` | `walkV1` yields `liftsContent` controllers as `template-controller` rows named by `attributeName`; v1 `inShadowRoot` from the root node of `container.element`; `controllerRect` outlines a v1 template controller from its first view's `firstChild` to its last view's `lastChild`. Hide settings and defaults as on v2. | Parity; `compose` and `router-view` are v1 custom elements, already rows; the v2 "shadow DOM" badge means "rendered inside a shadow root". |
| R19-3 | `aurelia1-performance-track` | The R18-4 lifecycle wrap emits Components measures (`bind` to end of `attached`: activate; `detached` to end of `unbind`: deactivate) for custom elements while the track is on; the R18-5 `handleEvent` wrap calls `spanEvent`. `PERFORMANCE_TRACK_V1_NOTE` is removed. | Parity with one wrap per concern; no second patch of `Controller.prototype` or `Listener.prototype`. |
| R19-4 | `aurelia1-plugin-panels` | `builtIns` reads v1 records by shape through `v1Instance` (`I18N`, `DialogService`, `Validator`); the three providers are reused, the v1 Dialogs table is Component, Lock, Order. Plugin packages go into the v1 fixture only, from the public registry, behind `?plugin`. | Parity; all state is in public fields of aurelia-i18n 4.0.4, aurelia-dialog 2.0.0, aurelia-validation 2.0.0. |
| R19-5 | `inspector-di-no-create` | `existingInstance(container, key)` in `di.ts` (resolver along `parent`, one alias, instance only when the resolver already holds one; a resolver key gives none) replaces `container.get` in `extractEnhancedDependencies`; `strategyOf` moves to `di.ts`. | Reading must never construct a transient or run a callback in the user's app; R18-2 already reads v1 this way. |
| R19-6 | `round-18-leftovers` | Slot, filled from the round 18 QA report; built first. | As round 16 item 5. |

### 25.1 Contract additions (`src/shared/types.ts`)

None. v1 template controllers use the existing `ComponentNode.kind: 'template-controller'`; v1 profiler spans use the existing `compile`, `render` and `update` kinds.

### 25.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| v1 template wraps | only while profiling; restored on stop |
| v1 update wrap for the profiler | one flag check per `updateTarget` while neither tracking nor profiling, as on v2 |
| v1 Performance track | one `track.on` check per wrapped hook and `handleEvent` while off |
| DI section read | no `container.get`, no instance created, on v1 and v2 |

### 25.3 Drift checklist additions (§10)

- [ ] `grep -n "isV1()" src/hook/updates.ts` finds no profiler guard.
- [ ] `grep -rn "PERFORMANCE_TRACK_V1_NOTE\|only navigation and messages" src` finds nothing.
- [ ] `grep -n "container.get" src/hook/install.ts` finds no call in `extractEnhancedDependencies`.
- [ ] `grep -c private-registry e2e/fixtures/aurelia1-app/bun.lock` is 0.

## 26. Round 20 decisions (2026-12-07)

Owner: Architect with the Project Owner and the Senior Engineer. Binding for the changes of roadmap "Next: round 20"; each change's `design.md` holds the detail. Source: `code-review-rounds-13-14.md` (hot spots, cleanups 1, 2 and 4, nit 5), `backlog.md` "round-16 candidates" 2-6, the round 19 "Left out" notes. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no new hook method, no pre-hook bytes, no visible text change.** Every item is behaviour-neutral except R20-3's catch. Measured at `af4f624`; written against the code as round 19 leaves it (roadmap "Assumed about round 19").

| Id | Change | Decision | Why |
|---|---|---|---|
| R20-1 | `hook-value-modules` | Expression code (unparse, evaluate, referenced names, binding expression and details) lives in `src/hook/expression.ts`; the expandable value registry and value-to-row conversion in `src/hook/debug-values.ts` (`createDebugValues(deps)`). Moved, bodies unchanged; the registry object stays the one `install()` receives. | Review cleanup 1; the two largest self-contained blocks, testable without `install()`. |
| R20-2 | `hook-snapshot-modules` | DI snapshot of both versions in `src/hook/di-snapshot.ts`, Template snapshot in `src/hook/template-snapshot.ts`, lifecycle, computed and route readers in `src/hook/component-extras.ts`. Only `src/hook/v1.ts` names `_resolvers` (code and comments); spec `di-introspection` says so, matching `prehook.spec.ts`. | Review cleanup 1; the DI block changed in rounds 18 and 19, and a comment in `install.ts` failed round 18 QA. |
| R20-3 | `hook-install-wiring` | Component info readers in `src/hook/component-info.ts`, property watchers in `src/hook/property-watchers.ts`. `install.ts` registers `au-started` and `aurelia-composed` once each through one dispatcher (`onAppEvent`), handlers in today's order, each inside its own `try`; `appRecords()` is the only app-record call. `detachAllPropertyWatchers` and `findElementByComponentInfo` are removed from the hook. `install.ts` holds only module creation, wiring and the hook API object. | Review cleanup 1 and nit 5; §21 M1 (our throw never reaches the page); dead methods. |
| R20-4 | `editor-open-module` | `src/sidebar/editor-open.ts` (no `chrome.*`, no DI) owns the editor link, the open call, the clipboard fallback, every "did not open" text and the editor types; `SidebarDebugHost` only locates the source (`locateForEditor`); `EditorOpener` joins the two. | Review cleanup 2; the host stays the only `chrome.*` module in `src/sidebar` and loses the part that is not. |
| R20-5 | `styles-per-area` | Shared component styles live in `src/sidebar/styles/*.css`, contiguous runs of the old sections, imported once each in cascade order by `src/sidebar/sidebar-app.css`, which holds no rule. No stylesheet is paired with a component both surfaces register; panel-only components keep their `foo.css`. | Review cleanup 4; the Vite pairing would emit a shared component's stylesheet with `build/devtools-shell-*.js`, which neither page links (`710ae99`). |
| R20-6 | `round-19-leftovers` | Slot, filled from the round 19 QA report; built first. | As R19-6. |

Not taken (roadmap "Left out"): one guard helper for page-facing patches (the wraps are outside `install.ts`, one is in the pre-hook bundle, each has a rethrow test); the v1 navigation adapter move (superseded by a round-21 candidate: the whole v1 Timeline branch into `src/hook/v1-timeline.ts`).

### 26.1 Contract changes

- Hook methods (§4.1) removed: `detachAllPropertyWatchers`, `findElementByComponentInfo`. No other hook method and no `src/shared/types.ts` change.

### 26.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| `src/hook/install.ts` | ≤ 1400 lines after R20-3 |
| Shared style files | each `src/sidebar/styles/*.css` ≤ 400 lines |
| Behaviour-neutral proof | `dist/build/prehook.js` byte-identical per item; `dist/build/sidebar.css` and `panel.css` byte-identical across R20-5; unit and e2e suites green, docs screenshots unchanged beyond timestamp and bundle-hash noise |

### 26.3 Drift checklist additions (§10)

- [ ] `grep -rln "_resolvers\?\b" src/hook` lists only `src/hook/v1.ts`.
- [ ] `install.ts` calls `listen` for `au-started` and `aurelia-composed` once each (one loop over `appHandlers`); the event names also appear in the `onAppEvent` type lists and the `preHookTypes` list.
- [ ] `grep -c "getAppRecords(window, pre)" src/hook/install.ts` is 1.
- [ ] `grep -rn "detachAllPropertyWatchers\|findElementByComponentInfo" src` is empty.
- [ ] `grep -n "clipboard\|openEditorUrl\|editorUrl" src/sidebar/sidebar-debug-host.ts` is empty.
- [ ] No `.css` next to the `.html` of a component registered in both `src/sidebar/main.ts` and `src/panel/main.ts`; `sidebar-app.css` has only `@import`s after its header comment.

## 27. Round 21 decisions (2026-12-07)

Owner: Architect with the Project Owner. Binding for the changes of roadmap "Next: round 21"; each change's `design.md` holds the detail. Source: `explore-round-21.md` (framework file:line per topic). **No new manifest permission, no new extension dependency, no `chrome.debugger`, no pre-hook bytes.** Written against the code as round 20 leaves it: the inspector readers are in `src/hook/component-info.ts`, `expression.ts` and `debug-values.ts` (R20-1 to R20-3); function names are binding, line numbers are not.

| Id | Change | Decision | Why |
|---|---|---|---|
| R21-1 | `scope-chain` | One module `src/hook/scope-chain.ts` owns scope reading for every feature: `scopeOf(binding)` (v2 `binding._scope ?? binding.s`, §1.4; v1 `binding.source`), `whereIs(scope, name, ancestor)` (a copy of v2 `Scope.getContext`, runtime scope.ts:21-67, override context before binding context, stops at `isBoundary`; v1 `getContextFor`, aurelia-binding.js:45-67), `framesOf(start)`. Frames are labelled by matching `controller.scope === frame` along `controller.parent`; repeat via `definition.name === 'repeat'` and public `forOf`/`views`, `with` via public `value`. Repeat context reads the nearest repeat or `with` frame (v2 from `scope.parent`, v1 with the item). `getFromScope` uses `whereIs`. New hook method `getScopeChain`. Scope chain rows are read-only and not loggable. | Only public Scope and Controller fields plus the namecache field; one lookup rule so the inspector, Template section and data flow agree; fixes the empty v2 and item-less v1 Repeat context. |
| R21-2 | `data-flow-scopes` | `upstream` adds a template-controller hop when the parent binding's root resolves (`whereIs`) to a repeat item or a `with` context, then follows that controller's `items`/`value` binding. Item position is the index in `Repeat.views` (`v.scope === S.scope`), never `$index`; a `with` is matched by `context === with.value` (its `view.scope` goes stale, with.ts:27-41). Map keys by `[...items.keys()][i]`. `DataFlowHop` gains `note?: string`; `mode` stays non-null (a contextual hop carries the repeat binding's mode). Aurelia 1 finds the controller through the comment anchor (`au.repeat`/`au.with`, aurelia-templating.js:3132-3193); no anchor ends the chain, never a guessed owner. | Fixes the misleading "app · user" and the v1 "?" owner with no mangled field (`_forOfBinding`, `_normalizedItems`, `_scopeMap`, `_localNames` are out). |
| R21-3 | `editing-gaps` | `evalHook` writes top-level number and bigint arguments as JS source (`Infinity`, `-Infinity`, `NaN`, `-0`, `<n>n`) and every other argument with `JSON.stringify`, unchanged. `null` and `undefined` rows are `canEdit: true`; their input is parsed with `parseNewValue`, the only type-changing edit. Custom attribute bindables are editable through `setPropertyById` (same observer path). Never: whole-object replace, key rename, string-to-number switch, Store Add/Delete, scope value edits. | One real bug (non-finite numbers became `null`), the most common missing edit, no new write path. |
| R21-4 | `aurelia1-router-details` | v1 snapshot: a route is active when `currentInstruction.config` is it or its `/*childRoute` clone (aurelia-router.js:716-728, 868), never by navModel; the wildcard param is dropped. `testRoute` result gains `child?: RouteTestResult` (v1, the active route's first viewport `childRouter`, recognizers only, never `_createNavigationInstruction`) and `rest?: string` (v1 without a child router, v2 from `residue`). v1 Performance track: `recordV1Navigation` feeds `spanNavigation`; router channels never reach the Messages track; `patchHistory` emits no Router mark (it stays for the Timeline). | Fixes the missing active route under child URLs; v1 Router entries match v2 and spec "Messages track". |
| R21-5 | `soak-check` | One opt-in Playwright spec (`SOAK=1`, `bun run e2e:soak`, default ten minutes) on the v2 fixture's `?soak` ticker; it checks every minute that the panel answers within 2 s and that each named buffer is at or under its cap, and fails with the buffer's name and size. Not in the default suite; run at each round's QA. | The caps are unit-tested one by one; nothing tests them together over time. |
| R21-6 | `round-20-leftovers` | Slot, filled from the round 20 QA report; built first. If room: the Messaging unsupported notice in design-constraints §10 words, and the popup text "Open DevTools and select the Aurelia panel." | As R20-6; the two copy faults found in the Overview exploration. |
| R21-7 | (none) | Overview page (#19) is not built: versions are not readable at runtime on either framework, and every other fact has one place (Settings footer, header, Memory, tab empty states). Copy as Markdown is deferred long-term (user). Resources view, data flow into views and the v1 Timeline move are round 22. | Design-constraints "one place per action" and §10; the user's deferral. |

### 27.1 Contract changes

- Hook methods (§4.1) added: `getScopeChain(target: { componentId: string } | { nodeId: string }): ScopeChain | { error: string }`.
- `src/shared/types.ts`: new `ScopeChain`, `ScopeFrame` (`kind: 'component' | 'repeat' | 'with' | 'context'`, `label`, `componentId?`, `boundary`, `beyondBoundary`, `rows: Property[]`, `hidden: string[]`); `DataFlowHop.note?: string`; `RouteTestResult.child?: RouteTestResult` and `rest?: string`.
- Sidebar debug host: `evalHook` argument encoding (R21-3), byte-identical for every non-number, non-bigint argument.

### 27.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| `getScopeChain` | under 20 ms per call on the fixture, rows through the existing value caps; `__items__` never read |
| `getDataFlow` | unchanged: under 50 ms per component with stressItems on (`e2e/tests/reactivity.spec.ts`) |
| Soak run | panel answers within 2 s each minute; Timeline buffer ≤ its setting, Messaging log ≤ 500, profiler activities ≤ 500, interactions ≤ 100; page and panel heap, read after a full garbage collection, within 2x of the lowest reading so far |

### 27.3 Drift checklist additions (§10)

- [ ] `grep -rn "binding.scope\b\|\$scope" src/hook` finds no binding-scope read outside `scope-chain.ts`.
- [ ] `grep -rn "_forOfBinding\|_normalizedItems\|_scopeMap\|_localNames" src/hook` is empty.
- [ ] `grep -n "spanMessage" src/hook/timeline.ts` has no call in the v1 router branch; `patchHistory` has no `track.on` branch.
- [ ] `soak.spec.ts` is skipped without `SOAK=1`.

## 28. Round 22 decisions (2026-12-07)

Owner: Architect with the Project Owner and the Senior Engineer. Binding for the changes of roadmap "Next: round 22", the RC1 round; each change's `design.md` holds the detail. Source: `closeout-round-22.md` (123 open items, one decision each), the release files in the repo. **No new manifest permission (R22-7 may remove `activeTab`), no new extension dependency, no `chrome.debugger`, no pre-hook bytes, no own theme setting. Nothing is pushed, published or uploaded.** Written against the code as rounds 20 and 21 leave it; function names are binding, line numbers are not.

| Id | Change | Decision | Why |
|---|---|---|---|
| R22-1 | `round-21-leftovers` | Slot, filled from the round 21 QA report and the `backlog.md` inbox; built first. A blocker larger than one session becomes an extra round 22 item, never a round 23 by default. | As R21-6; RC1 must not ship a known round 21 defect. |
| R22-2 | `leak-check-recheck` | `SidebarDebugHost.finishLeakCheck`: when the collection rounds end above 0, wait 1 s through the host's timer and run the rounds once more before `finishLeakCheck`. No wait when the first rounds end at 0. No new hook method, no button. | Round 20 measured the false "still in memory" as GC timing, freed about 1 s later; `chrome.debugger` stays out. Built 2026-12-07 and reverted: not timing (counts unchanged after waits up to 15 s; freed only by a memory-reducing collection such as a heap snapshot); the guide documents the rare false report instead. |
| R22-3 | `review-nits` | Nits 1, 2, 3, 6, 7, 9 as the review suggests (`jetbrainsPorts` `readonly`, the e2e keeps setting it through `panel.eval`); `isStale` is false while the reload restore runs, which shows "Finding <name> on the reloaded page…". | Last open review findings; a wrong notice after every reload. |
| R22-4 | `plain-notices` | Messaging `unsupported` branch deleted if this build's hook can never answer it, else reworded; router-direct notice in design-constraints §10 form; one popup sentence for both versions; no visible "pending" outside promise branches. | Stale and forbidden copy users read first. |
| R22-5 | `e2e-gaps` | Seven e2e cases for shipped behaviour that is unit-tested only; fixture flags only (`?bigstate`, `/isolated/` with COOP/COEP headers); no product change. | RC1 ships no path a browser test never ran. |
| R22-6 | `rc1-version` | `package.json` `X.Y.Z-rc.N`; `manifest.json` `version` stays numeric `X.Y.Z` and `version_name` carries the full string; finals drop `version_name`. Release script and workflows map it; the deploy workflow skips GitHub pre-releases. The Settings footer shows `version_name ?? version`. | Chrome accepts only integers in `version`; an RC must never be uploaded by accident. |
| R22-7 | `store-listing-and-privacy` | Every manifest permission has a code reference and a justification line in `docs/store/listing.md`; unused ones are removed. `PRIVACY_POLICY.md` matches the manifest and names `localStorage`, user-saved files and the local IDE request. Store images come from an opt-in `STORE=1` pass of the docs screenshot spec. | Store review needs them; the policy contradicts the manifest today. |
| R22-8 | `readme-and-guide` | README, user guide, Antora pages and `CLAUDE.md` read against the RC1 build, section by section; `TODO.md` deleted. | Docs must describe the build that ships. |
| R22-9 | `changelog` | `CHANGELOG.md` in Keep a Changelog form, user words only, no internal ids; short release notes in `docs/store/`. | No change record exists since 1.2.0. |
| R22-10 | `openspec-closeout` | Every finished change archived after its sync; `workspace-editor-root` closed with 5.2 as won't do; `save-page-and-ide-refusal` and `devtools-link-handler` stay open as waiting; `openspec validate --specs --strict` green. | Specs are the acceptance record of the release. |
| R22-11 | `rc1-qa` | The RC1 gate: unit, lint, build, `dist-prod` and production e2e, full Playwright, Aurelia 1 x3, screenshots (default and `STORE=1`), soak 10 min, pre-hook ≤ 3840, Store overhead measured, walkthrough gaps, local zip check; report in `docs/team/qa-rc1.md`. | "RC1 is ready when" in `closeout-round-22.md`. |

Not taken: every feature idea (`backlog.md` "Post-RC1", 55 items); the guard helper, command palette, section merges, hidden tabs and the other won't-do rows of `closeout-round-22.md` (28, each with its reason); the v1 Timeline module move (Post-RC1: no refactor right before a release candidate).

### 28.1 Contract changes

- No hook method and no `src/shared/types.ts` change. `manifest.json` gains `version_name` (R22-6) and may lose `activeTab` (R22-7).
- New main spec `release-packaging` (R22-6, R22-7, R22-9, R22-11): version pair, permission justification and privacy policy, changelog, RC gate.

### 28.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| Leak check | at most one extra 1 s wait and one extra set of collection rounds, only when the first rounds end above 0 |
| Overlay hover | at most one template-controller view scan per element change (R22-3 nit 2) |
| Soak run at RC1 | as §27.2, ten minutes, on the RC1 build |

### 28.3 Drift checklist additions (§10)

- [ ] `grep -rn "Not supported in this version\|side pane" src` is empty.
- [ ] `dist/manifest.json` `version` is numeric only; `version_name` present exactly when `package.json` has a pre-release suffix.
- [ ] Every entry of `manifest.json` `permissions` and `host_permissions` is justified in `docs/store/listing.md`, and `PRIVACY_POLICY.md` names no permission the manifest lacks.
- [ ] `openspec list` shows only open or waiting changes; `openspec validate --specs --strict` exits 0.

## 29. Round 25 decisions (2026-12-08)

Owner: Architect with the Project Owner. Binding for the changes of roadmap "Next: round 25" (Aurelia 1 first); each change's `design.md` holds the detail. **No new manifest permission, no new extension dependency, no `chrome.debugger`, no pre-hook bytes, no own theme setting. Nothing is pushed, published or uploaded.** Function names are binding, line numbers are not. R16-5 stands: new v1 logic lives in `v1.ts`, `router-v1.ts` or a sibling `v1-*.ts`, reached through instances.

| Id | Change | Decision | Why |
|---|---|---|---|
| R25-1 | `v1-route-of-component` | Active Aurelia 1 route nodes carry `componentId` (`buildV1Snapshot` deps gain `getInstanceId`); `extractRouteInfo` asks the router tree on both versions after `routeConfig`. | aurelia-router never sets `routeConfig`; the v2 path already exists. |
| R25-2 | `v1-router-hook-owners` | One `wrapV1RouteViewModels` in `v1.ts` (wraps `CompositionEngine.ensureViewModel`) serves the profiler and the leak check. Spans and leak items made before a controller exists wait in `WeakMap`s keyed by view-model and get their `componentId` at `bind`; no strong reference to a view-model. | One wrap instead of two; the leak check must never keep what it checks. |
| R25-3 | `v1-app-start-profile` | A hook-side `trapV1Aurelia` (setter for `aurelia` on `Node.prototype`, own property defined and trap removed on first set, only on an armed Reload and profile) gives the `Aurelia` instance before `setRoot`; `wrapV1` splits into a container part and a controller part. The `aurelia-composed` adoption stays as fallback. | aurelia-framework sets `host.aurelia` before composing the root; the pre-hook must not grow. |
| R25-4 | `v1-scope-chain-repeat` | `v1TemplateController` and `v1Declaration` move from `reactivity.ts` to `v1.ts`; Scope chain and Reactivity share them. | One v1 anchor lookup. |
| R25-5 | `v1-timeline-module` | `createV1Timeline(ctx)` in `src/hook/v1-timeline.ts` holds every Aurelia 1 part of the Timeline; the move is its own behaviour-neutral commit; then a v1 navigation trigger from aurelia-router's `isNavigatingBack`/`isNavigatingForward`, read at `processing` and kept per instruction (built; the planned `popstate`/`hashchange` window was dropped because Back's `popstate` reaches the hook only after the whole navigation). | Backlog #47 waited for a v1 Timeline change; this is it. |
| R25-6 | `inspector-router-hooks` | `extractLifecycleHooks` returns implemented router hooks with `router: true`; `lifecycleHookSource` accepts `V1_ROUTER_HOOKS`. | Router hooks are where a routed component's time goes. |
| R25-7 | `inspector-value-filter` | The inspector filter matches the row's shown value text as well as its name, in the panel only from data it already has; no eval per keystroke. | Find a value without expanding every row. |

### 29.1 Contract changes

- `RouteNodeInfo.componentId` is now set on active Aurelia 1 nodes (R25-1). The lifecycle hook row gains an optional `router?: true` (R25-6). No new hook method.

### 29.2 Budgets (additions to §6)

| Item | Budget |
|---|---|
| v1 recording cost (R25-2, R25-5) | 500 counter clicks, median of 7: within run noise of the round 24 QA numbers (v1 idle 4.3-8.1 ms, Timeline 7.1-8.8 ms) |
| Inspector filter keystroke (R25-7) | under 16 ms for 2 000 rows, no eval |

### 29.3 Drift checklist additions (§10)

- [ ] `src/hook/timeline.ts` holds no Aurelia 1 logic beyond the version check and the `createV1Timeline` call (`grep -n "v1\|V1" src/hook/timeline.ts`).
- [ ] `grep -rn "shortcut: v1 repeat frames\|shortcut: on Aurelia 1 the chain starts" src` is empty.

## 30. Round 34 decisions: Sources pane (2026-12-12)

- **Third surface.** `sources.html` (`src/sources/`) is a `DevtoolsShell` created by `devtools.ts` with `chrome.devtools.panels.sources.createSidebarPane('Aurelia', …)`. No manifest change or permission. It joins `activeFrames`, `dispatchPanelVisibility` and `syncStreaming` like the Elements pane, as `FrameSurface` `'sources'`. It links `build/sidebar.css` instead of importing the styles, so they stay out of a shared chunk.
- **Selection hand-over (contracts in `src/shared/types.ts`).** `DevtoolsShell.onElementPicked` dispatches `SELECTION_REPORT_EVENT` (`{ componentId, frameUrl }`, `SelectionReport`) on its own window. The devtools page listens on the panel and Elements pane windows, keeps the last report (cleared when a new document loads) and, on the Sources pane's `onShown`, stores it as `LAST_SELECTION_KEY` on the pane window and dispatches `LAST_SELECTION_EVENT`. No hook change, no new transport.
- **Reads.** On show, on Refresh and on each `sources.onSelectionChanged` (it fires at each pause), through `SidebarDebugHost.onSourcesSelectionChanged`. The pane never follows the Elements selection (`followsElements = false`).
- **Paused-frame scope.** While paused, `inspectedWindow.eval` runs in the paused call frame, so every expression of the devtools page and the debug host reaches page state through `globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` (and `globalThis` for the detection globals), never a bare `window`. Expressions that declare `hook` do so inside their own function. Bare `location` and `performance` remain in the page url, origin and timeOrigin reads; a paused frame with locals of those names would mislead them (not covered, the e2e checks `window`, `document` and `hook`). `$0` reads belong to the Elements pane only.
- **No editing.** The pane binds the inspector's new `editable` (false), which drops edit and force controls only; `readonly` keeps meaning a detached component.

## 31. Round 42 decisions: plugin value editing and Timeline rows (2026-12-14)

| ID | Change | Decision | Why |
| --- | --- | --- | --- |
| R42-1 | `plugin-extras-b` | Contract method `onEdit(editId, value, context)`: a row's `edit` id survives sanitizing only for plugins with `onEdit`; the hook call `editPluginValue(pluginId, editId, value, componentId?)` passes only string, number, boolean or null and answers `{ ok: true }` or `{ error }`. `plugin-content` maps an edit by row label to its edit id, pulls again after the answer and shows "Could not set <label>: <message>". The Sources pane passes `editable` false, so it shows no editor. | Reuses the property-list editor and the isolated call path; no new UI flag in the content. |
| R42-2 | `plugin-extras-b` | Contract method `timeline(record)`: the hook hands each plugin a `record` while the Timeline records the `plugins` layer and `null` on stop, layer off, unregister, Clear (then a fresh `record`) and DevTools close. A session counter makes a kept `record` a no-op. Rows: layer `plugins`, title cut at 200, detail flattened to primitives with `Plugin: <label>`, finite `duration` ≥ 0 kept. The panel shows the Plugins chip (key 6) only while `getPlugins()` lists a plugin with `hasTimeline`; the layer itself is an ordinary layer in the hook and on by default. | No cost while not recording; one shared layer keeps the chip row stable; the buffer cap bounds what a plugin can write. |
| R42-4 | `merged-frame-tree` | Replaces R6-6 for the panel. The Frame select goes; each listed iframe (an app, or "(cannot inspect)") is a frame row of the Components tree, placed after the children of the top-frame component that renders its iframe (hook read `getFrameHosts()`: each iframe's resolved `src` and `overlay.nearest(iframe)` id, one top-frame eval per tree read, only when frame rows exist), else at the end of the top level; at most 8, then "<n> more frames not listed". A frame's tree is read (`getComponentTreeV2(options, frameURL)`) only while its row is expanded; the panel tells the DevTools page its read set (`au-devtools:frame` `reads`: the top frame plus the expanded frames, at most 10 frames per surface with the selection's frame), and `devtools.ts` installs, streams and applies the settings in exactly those. Rows inside a frame have the key `id@<frame URL>`; top-frame keys stay `aui-N`, and `id@` names the top frame explicitly for hover and Reveal while an iframe is selected. Selecting a frame component calls `followFrame(url)`: the debug host's selected frame moves there (inspector, editing, `$au`, counts), every tab but Components mounts again (new tab objects in the repeat) and the toolbar shows "App in <host/path>". A top frame without an app makes the other tabs follow the first iframe app. An eval that fails with `E_NOTFOUND` marks the frame gone so its lingering document is not listed; since round 102 (`iframe-reload-not-gone`) only when the top page holds no iframe with that address any more, or the frame has not answered for 10 seconds. | One tree for the whole page without a frame id or new permission; a page without iframes makes no extra eval (no frame row, no owner read); the other tabs keep their one-app contract, made visible by the label. |
| R42-3 | `optional-host-permissions` | `host_permissions` is `http://localhost/*` and `http://127.0.0.1/*` (the IDE, the JetBrains search and the local workspace file); `file:///*`, `http://*/*` and `https://*/*` move to `optional_host_permissions`. No new required permission, no API permission. The per-site request flow (D2-D5 of the change) is not built: the spike found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a map on a non-local host loads with no optional permission granted, `inspectedWindow.eval` and `getResources` need none either, and a request would only show Chrome's prompt with no effect. A trusted click in the panel is accepted as a user gesture (the request stays open on Chrome's prompt); a `chrome.developerPrivate.addHostPermission` call and a seeded profile preference did not grant it headless. Round 43 (user, 2026-12-14: "keep host permissions as built"): the manifest stays as built, the optional entries stay reserved, and the prompt flow and its notices are not built. | Least privilege on paper with no loss: Open in Sources and Open in editor keep working on every host (e2e on `aurelia.test`). If Chrome ever stops counting content-script hosts for extension pages, the reserved optional entries let a later version ask per site from Open in Sources or Open in editor. |

## 32. Round 48 decisions: editor handoff (2026-12-15)

| ID | Change | Decision | Why |
| --- | --- | --- | --- |
| R48-1 | `editor-handoff-audit` | Custom-scheme editor links (`vscode://`, `zed://`, `jetbrains://navigate`, Custom URL) stay on `chrome.tabs.update(inspectedTabId, { url })` from the panel, the panes and the devtools-page link handler. Measured in real headless DevTools (Chrome for Testing 151.0.7922.34, `e2e/tests/editor-guard-devtools.spec.ts`, v1 and v2): on a page with a `preventDefault` `beforeunload` guard and a user gesture, Chrome shows the page's `beforeunload` dialog once for Open in editor, for Open in editor while paused at a breakpoint, and for a DevTools link; dismissing it keeps the URL, and no tab is added. So the guard does run (outcome B). That reproduction used the VS Code preset once; the committed spec uses a Custom URL with the unhandled scheme `aurelia-devtools-test://`, which takes the same `tabs.update` path and guard but cannot start an app even if a later Chrome skips the guard. The alternatives: a hidden iframe in the panel navigated to `vscode://` inside a click made headless Chrome exit at once (the browser closed), and a background `chrome.tabs.create` closed after load or 2 s would show Chrome's own "Open Visual Studio Code?" prompt in a tab the user does not see and then close it, so first-time users would never get the editor; that path was also not run, because this machine has a real `vscode:` handler. Neither passes, so D3 option 3 applies: keep `tabs.update` and say in the guide that a "Leave site?" page asks first. | The guard costs one question on pages that set one; the other ways risk a crash or a lost editor for everyone. Round 44 bug 6 (empty tab) stays fixed. No new permission. Revisit if Chrome exposes protocol launches to extensions. |
| R48-2 | `editor-handoff-audit` | Custom-scheme opens say "Sent <file>:<line> to <editor>. If nothing opens, check that <editor> is installed."; `openEditorUrl` and the link handler carry a `shortcut:` comment (Chrome gives no answer for an external protocol). jetbrains:// messages name the project (`jetbrainsProject(root)`, the folder name the link uses) and both causes. `openEditorUrl` no longer scans the JetBrains ports; `openEditorAt` does, for its "No JetBrains IDE answers" message, so a console link with the IDE closed asks one port and falls back to Sources at once. | Honest wording; no port scan nobody reads. |
