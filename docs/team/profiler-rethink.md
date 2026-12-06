# Profiler rethink (round 11 proposal)

Owner: Architect. Written 2026-12-06 on `feat/aurelia-panel`, while round 10 (UX simplification) was in progress. No code was changed.

Status 2026-12-06: planned as round 11 (`roadmap.md` "Next: round 11", `architecture.md` §17). Spikes S1-S5 ran on 2026-12-06; their results changed §4.2 (no fixed join window for `HttpClient`), §3.1 (compile spans from `TemplateCompiler.compile`), §3.3 (requests not started by a hook do not open activities) and §5.2 (the extension's own listeners are left out). The openspec changes under `openspec/changes/` are binding where they differ from this proposal.

User request (verbatim): "rethink profiler - more waterfall typed profiling, promises (fetch) measurement, memory, leakage checks take round 11 if needed".

Constraints carried in: no `chrome.debugger` permission, no new extension dependencies, the MAIN-world pre-hook stays under 4096 bytes built, recording costs nothing while off, and round 10's rules hold: self-evident UI, no hidden actions, plain words, one name per thing (`design-constraints.md` §10).

---

## 1. Current state

**Hook** (`src/hook/profiler.ts`, wired in `install.ts:136`):
- One patch point: the `Controller.prototype.activate/deactivate` wrapper in `timeline.ts` (`lifecycleWrapper`), shared with the Timeline Lifecycle layer, the Performance track, error capture and pending activations (`pending.ts`). It records only custom elements.
- Per span: component id, name, `activate`/`deactivate`, start, end (sync return or promise settle), `parentId`, `awaited` (return to settle), `async` (ended after its frame closed).
- Binding update cost per component per frame, from the `updateTarget` wrapper (`updates.ts`).
- Records are grouped into **animation frames** (open on first record, close on rAF or 100 ms). Caps: 500 frames, 20,000 spans. Clock: `performance.now()`. Timeline and Store use `timelineClock()` (`timeOrigin + now`), so the two are not directly comparable today.
- Aurelia 2 only (`{ error: 'unsupported' }` on Aurelia 1). Pull only (`startProfiling` / `stopProfiling` / `getProfilingStatus`).

**Panel** (`src/panel/tabs/profiler-tab.*`, shared math in `src/shared/profile.ts`): Record / Clear, a frame strip (longest frame selected), Flame graph (SVG, one row per depth, hatched waiting segment, "N small spans" merge) and Ranked (self + update time, Awaited column), a detail line with Select in Components, Open in Sources and Open in editor.

**What it cannot say today**
- Which *phase* took the time: `binding`, `bound`, `attaching`, `attached` are hidden inside one `activate` bar.
- Router hooks (`canLoad`, `loading`, `loaded`, `canUnload`, `unloading`) and the navigation they belong to.
- What a hook was waiting *for*: a 200 ms "awaited" segment is a fetch, a timer or a child; the Profiler cannot tell.
- Template compile and render cost.
- Anything that spans more than one animation frame reads as fragments: a navigation that waits for data is split over several frames and its spans are marked `async`.
- Nothing about memory or leaks. Backlog item 16 ("Statistics and leak snapshot") and item 14 ("Navigation waterfall") are open.

**Timeline overlap today.** The Timeline's Lifecycle layer writes one row per `activate`/`deactivate` with a duration; the Profiler draws the same calls as bars. Two surfaces show the same durations.

---

## 2. Goals

1. One **waterfall per activity** (a navigation, a click, an activation): typed rows for navigation, component activation, each lifecycle and router hook, template compile/render, requests and binding updates, with own time and waiting time apart.
2. **Requests attributed** to the hook that started them, with an honest word for how sure we are.
3. **Memory** figures that are exact where we can count, and labelled honestly where Chrome only gives a rough number.
4. A **leak check** a first-time user can follow without docs, which tells "kept for reuse by Aurelia" apart from "still in memory after removal".
5. The Timeline and the Profiler do not show the same thing twice; each links to the other.

Non-goals: heap snapshots and retainer paths (Chrome's Memory panel does that, and it needs the debugger protocol), CPU sampling (Chrome's Performance panel), a network panel.

---

## 3. Waterfall

### 3.1 What the hook can measure

| Item | Today | How (new) | Verified |
|---|---|---|---|
| CE `activate` / `deactivate` span, waiting time | yes | unchanged | `timeline.ts` |
| `binding`, `bound`, `attaching`, `attached`, `detaching`, `unbinding` own time + waiting | no | wrap the **view-model class prototype** hook while recording. The controller calls `this._vm.binding(...)` etc. (`runtime-html/src/templating/controller.ts:685, 737, 816`), so a prototype wrapper sees every call. | source, rc.2 |
| Router hooks `canLoad`, `loading`, `loaded`, `canUnload`, `unloading` | no | same prototype wrap. The router calls `this._instance.loading!(...)` (`router/src/component-agent.ts`); `ComponentAgent`'s own methods are `_`-prefixed and mangled, so the view model is the only stable place. | source, rc.2 |
| Navigation span (start, end/cancel/error, path) | Timeline/Performance track only | reuse the existing `EventAggregator.publish` tap (`au:router:navigation-*`), already used by `spanNavigation` | `timeline.ts` |
| Template compile | no | wrap `Rendering.prototype.compile` (public; reached through `getByName(container, 'IRendering')` + `methodOwner`). Compile is cached per definition, so a bar appears on first use only, which is exactly the interesting case. | `rendering.ts:92` |
| Template render | no | wrap `Rendering.prototype.render(controller, …)`; its first argument names the owner. | `rendering.ts:173` |
| Binding updates | yes | unchanged, now per activity instead of per frame | `updates.ts` |
| Requests | no | §4 | |
| Aurelia work between hooks (binding bindings, DOM insertion) | hidden in self time | not wrapped: shown as the activation's remaining own time, labelled "Aurelia" | derived |

Rejected for phases: registering our own `@lifecycleHooks` class. `LifecycleHooks.resolve` caches one lookup per container in a closure `WeakMap` on first use and only accepts classes passed through the private `definitionMap` (`lifecycle-hooks.ts`), so a late registration is never seen.

Rules for the prototype wrap (new helper next to `wrapOnce`, because `wrapOnce` never restores):
- Patch lazily: the `activate` wrapper, while profiling, wraps the hooks found on `methodOwner(viewModel, hook)` once per prototype (never `Object.prototype`).
- **Restore on stop**, but only where `proto[hook]` is still our wrapper; otherwise leave it in place gated off (someone wrapped after us).
- Keep `wrapper -> original` in a `WeakMap`, and make `lifecycleHookSource` unwrap it, so Open in Sources still opens the user's hook.
- Hooks defined as instance fields (arrow functions) are not wrapped; they show up as part of the activation's own time. Say so in the docs.

### 3.2 Owner stack (shared with §4 and §6)

Every wrapper pushes `{ spanId }` before the synchronous call and pops after it returns. The top of this stack is "the hook that is running right now". It costs one array push/pop per wrapped call while recording. It is the basis of request, listener, interval and subscription attribution.

### 3.3 Activities instead of frames

A frame is the wrong unit for async work: a navigation that waits for data spans many frames. Proposal: group records into **activities**.

- An activity opens at the first record after idle.
- It closes when nothing is open (no span waiting, no request in flight) and 100 ms passed without a new record. Hard limit 30 s, then it is cut (`cut: true`, copy "Cut at 30 s").
- Its label comes from its first trigger: a navigation (`Navigation to /users/1`), a DOM event through the existing `handleEvent` tap (`click → addUser()`), a root activation (`toggled-panel activate`), a request (`Request GET /api/poll`), otherwise `Updates`.
- Caps stay: 500 activities, 20,000 spans.

### 3.4 Data model (snapshot version 3)

```ts
export type WaterfallKind = 'navigation' | 'activate' | 'deactivate' | 'hook' | 'router-hook' | 'compile' | 'render' | 'request' | 'update';
export interface WaterfallSpan {
  id: number; parent: number | null; kind: WaterfallKind;
  label: string;                 // 'loading', 'GET /api/users/1', '/users/1'
  componentId?: string; name?: string;
  start: number; end: number;    // performance.now() ms
  waiting?: number;              // returned → settled
  count?: number;                // updates
  request?: { method: string; url: string; status?: number; failed?: true; by?: { spanId: number; how: 'in' | 'while-waiting' }; timing?: RequestTiming | 'hidden' };
}
export interface RequestTiming { connect: number; waitingForServer: number; download: number }
export interface Activity { index: number; start: number; end: number; trigger: { kind: 'navigation' | 'event' | 'activation' | 'request' | 'updates'; text: string }; spans: WaterfallSpan[]; cut?: true }
export interface ProfileSnapshot { version: 3; timeOrigin: number; startedAt: number; stoppedAt: number; truncated: boolean; activities: Activity[] }
```

`timeOrigin` lets the panel convert to the Timeline clock (`timeOrigin + t`) for cross-links, while Resource Timing entries (also `performance.now()` based) join without conversion. `ProfileSpan`/`ProfileFrame` and the frame code go when the panel switches to v3.

### 3.5 UI

Layout (replaces frame strip + Flame graph; Ranked stays):

```
[● Record] [Reload and profile] [⊘ Clear]   View: [Waterfall] [Ranked]          Recording… 3 s, 2 activities
Activities                      | 0 ms      100       200       300       400
▸ Navigation to /users/1  412 ms| ▼ Navigation to /users/1        ████████████████████████████████
  click → addUser()         9 ms|   ▼ user-detail activate          ██░░░░░░░░░░░░░░░░░░░░░██
                                |       loading()                    █░░░░░░░░░░░░░░░░░░░░
                                |         GET /api/users/1            ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒
                                |       template compiled              █
                                |       binding()                                         █
                                |     ▸ user-card activate                                 ██
Legend: ■ Navigation  ■ Components  ■ Hooks  ■ Router hooks  ■ Requests  ■ Templates  ■ Updates  ▨ Waiting
[Zoom in] [Zoom out] [Fit]
user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms · started 1 request   [Select in Components] [Open in Sources] [Open in editor]
```

- **Activities list** (left): `role=listbox` "Activities", options named "<label>, <ms> ms". The longest is selected after Stop (as today).
- **Waterfall** (right): `role=tree` "Waterfall", one row per span in start order, nested by parent (`aria-level`); Up/Down move, Left/Right collapse/expand, Enter selects. Name column on the left (indent), bar on a shared time axis with a ruler. Own time is solid; waiting is the existing hatch pattern (not colour), so it reads without colour.
- **Types and colours**, tokens in `tokens.css` (light and dark), following DevTools' Performance categories with the Aurelia magenta reserved for Aurelia's own work: Navigation `--wf-navigation` (teal), Components `--wf-component` (magenta), Hooks `--wf-hook` (light magenta), Router hooks `--wf-router` (teal light), Requests `--wf-request` (DevTools "Loading" blue), Templates `--wf-template` (DevTools "Rendering" purple), Updates `--wf-update` (DevTools "Scripting" yellow).
- **Legend** always visible under the waterfall; each item is an `aria-pressed` toggle with its word ("Requests") that hides or shows that type. No icon-only items.
- **Zoom**: three labelled buttons `Zoom in`, `Zoom out`, `Fit` (keys `+`, `-`, `0` while the waterfall has focus). Zoom keeps the selected row in view. No drag-to-zoom in round 11.
- **Row cap**: 1,000 rows drawn, then a row "Show 500 more" (a visible button, not a hidden scroll trick).
- **Ranked** keeps its role and keys; columns become `Component`, `Own time`, `Waiting`, `Requests`. The `Awaited` header becomes `Waiting` (round 10 §15).

Detail line copy per kind (exact):
- hook: `<name> · <hook>() · <ms> ms · own <ms> ms · waiting <ms> ms · started <n> request(s)` (parts with 0 are left out), buttons Select in Components, Open in Sources (opens the hook function), Open in editor.
- activation: `<name> · activate · <ms> ms · own <ms> ms · Aurelia <ms> ms · waiting <ms> ms · parent <parent>`.
- request: `GET /api/users/1 · 200 · 180 ms · started in user-detail loading()`; or `· probably started by user-detail loading() (it was waiting at the time)`; or `· not started by a component hook`. Timing line: `connect 12 ms · waiting for server 150 ms · download 3 ms`, or `The server hides timing details (no Timing-Allow-Origin header).` Button `Copy URL`.
- navigation: `Navigation to /users/1 · 412 ms · ended` (or `cancelled`, `failed: <error>`), button `Show in Timeline`.
- compile: `user-detail template compiled · 3.2 ms · first use only`.
- render: `user-detail rendered · 1.1 ms`.
- update: unchanged from today.

States (exact copy): before recording `Press Record, use the app, then press Stop to see where the time went.`; empty `Nothing was recorded. Use the app while recording.`; cap `Recording stopped at the limit of 500 activities.` / `… of 20,000 spans.`; Aurelia 1 heading `The Profiler needs Aurelia 2`, text `This page runs Aurelia 1. The Timeline shows its navigations, event bus messages and errors.`, button `Show in Timeline` (round 10 rename).

### 3.6 Timeline relationship: link, do not merge

Recommendation: **link**. The Timeline is the log of *what happened* (DOM events, event bus, navigations, errors, with payloads). The Profiler is *where the time went* (durations, nesting, waiting). Merging would put a waterfall inside a filtered log, or a log inside a waterfall; neither is self-evident.

- **Remove the Timeline's Lifecycle layer.** It is the only duplicate (durations of `activate`/`deactivate`). It is Aurelia 2 only already. The Performance track keeps its Components track (it is Chrome's panel, not ours).
- Profiler activity and navigation rows: `Show in Timeline` (uses the existing `showTimelineAt(t)`, with `timeOrigin + start`).
- Timeline rows whose time falls inside the shown profile: `Show in Profiler` (selects that activity and row). Only shown when a profile covers the time; no greyed-out button otherwise.
- `Reload and profile` reuses the Timeline's "Reload and record" injection (`sidebar-debug-host.ts:409`, `RECORD_ON_START_KEY`) with `{ profile: true }`, so startup activations and early requests are recorded without touching the pre-hook.

---

## 4. Requests (fetch, XHR, other promises)

### 4.1 Facts that shape the design

- **No initiator in Resource Timing.** `PerformanceResourceTiming` has `initiatorType` (`fetch`, `xmlhttprequest`) but no calling script or stack ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming)). Attribution must come from wrapping the call.
- **Cross-origin limits.** Without `Timing-Allow-Origin`, phase timings (`domainLookup*`, `connect*`, `requestStart`, `responseStart`), `transferSize` and `nextHopProtocol` are 0/empty; `responseStatus` and body sizes need a passed CORS check instead (MDN, same page). `startTime`, `responseEnd` and `duration` are always there.
- **Resource Timing buffer is 250 entries by default.** Use a `PerformanceObserver({ type: 'resource' })` while recording, never `setResourceTimingBufferSize` (it changes the page).
- **No async context.** `AsyncContext` is still Stage 2 (spec draft dated 16 June 2026, web integration still being specified) ([proposal](https://tc39.es/proposal-async-context/)). `console.createTask` only feeds DevTools async stack traces and gives JS no context. So we can know the owner only for code that runs synchronously inside a wrapped hook.
- **`@aurelia/fetch-client` captures `fetch` once.** `IFetchFn` registers `x.instance(fetch)` on first resolve (`fetch-client/src/http-client.ts:13-18`) and `HttpClient` calls `this._fetchFn`. A `window.fetch` wrapper installed after the app started never sees those calls. `HttpClient.prototype.fetch` is public and wrappable late.
- **Pre-hook budget.** `dist/build/prehook.js` is 3,940 of 4,096 bytes: 156 bytes left. A fetch + XHR wrapper does not fit, and early capture is solved by `Reload and profile` anyway.

### 4.2 Options

| Option | Attribution | Timing | Cost | Verdict |
|---|---|---|---|---|
| A. Pre-hook wraps fetch/XHR from page start | owner stack | call → settle | ~300+ bytes in pre-hook, runs on every page | **No**: no budget, and it runs on every site |
| B. Resource Timing only | none | full, phases if TAO | observer while recording | Part of the answer (timing) |
| C. Full hook wraps `window.fetch`, `XMLHttpRequest.prototype.open/send`, and `HttpClient.prototype.fetch` when an instance exists, while recording | owner stack at call time | call → headers (fetch resolves on headers) | one record per request | Part of the answer (attribution) |
| D. Overlap attribution: a request started while exactly one hook was waiting | "probably" | — | derived in the panel | Fallback, labelled as a guess |

**Recommendation: C + B + D.**
- C records `{ method, url, t, by }` where `by` is the owner stack's top. `HttpClient` is found from a live instance through the DI resolver state, never by resolving (as `di.ts` already does); spike S3.
- B joins each record to its Resource Timing entry by `name === url` and `|startTime - t| < 50 ms` (fetch-client interceptors can delay); end = `responseEnd`. Without a match (opaque or blocked), end = the fetch promise settling, and the detail says `time until the response headers arrived`.
- D: for a request with no owner, if exactly one hook was waiting when it started, show `probably started by <name> <hook>() (it was waiting at the time)`. Two or more candidates: `not started by a component hook`. Never guess silently.
- XHR: `send` records start; `loadend` records end.
- **Other promises** (timers, `import()`, custom awaits) are not wrapped: they appear as the hook's waiting time. Round 12 can add `setTimeout` attribution if users ask.
- Only while recording: the wrappers are installed at Record and restored at Stop when still ours (same rule as §3.1). URLs stay in the panel; nothing leaves the machine.

---

## 5. Memory

### 5.1 Facts

- `performance.memory` is non-standard, deprecated and Chromium only ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Performance/memory)). In current Chromium the default (non-precise) path rounds values to ~100 exponential buckets starting at ~10 MB and **refreshes at most once every 20 minutes** (`kTwentyMinutes` in [`memory_info.cc`](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/third_party/blink/renderer/core/timing/memory_info.cc)); only `--enable-precise-memory-info` lifts that. Useless for before/after comparisons.
- `performance.measureUserAgentSpecificMemory()` needs a secure, cross-origin isolated page (COOP + COEP) and throws `SecurityError` otherwise ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Performance/measureUserAgentSpecificMemory)). Chrome 89+; it resolves at the next garbage collection and forces one after a timeout "currently set to 20 seconds" ([web.dev](https://web.dev/articles/monitor-total-page-memory-usage)). Most dev servers are not isolated.
- Exact counts are cheap from the hook: live controllers by definition (tree walk), synthetic views, bindings, event bus subscriptions (`eventLookup`, `messageHandlers`), signal listeners (`ISignaler.signals`), DOM nodes under app hosts.
- `getEventListeners(target)` is a DevTools Command Line API, available to `inspectedWindow.eval` (we already call `inspect()` there, `sidebar-debug-host.ts:168`). The eval string can pass it into the hook call to count `window` and `document` listeners (spike S2).

### 5.2 Recommendation

Show **exact counts** as the main memory figures and **no heap number unless Chrome measured it properly**:
- Counts: `Components on the page`, `Removed components still in memory` (§6), `Views`, `Bindings`, `Event bus subscriptions`, `Signal listeners`, `DOM nodes in the app`, `Window and document listeners`.
- `Page memory` row only when `crossOriginIsolated`: `41.2 MB (measured by Chrome)`, while measuring `Measuring… Chrome measures at its next garbage collection, up to 20 s.`
- Otherwise one line under the table: `Page memory is only reported on cross-origin isolated pages. For heap size, use Chrome's Memory panel.`
- `performance.memory` is not shown (ASK USER 5).

Where: a **Memory** tab next to the Profiler (ASK USER 3). Chrome splits Performance and Memory the same way; a mode switch inside the Profiler would give one tab two different primary buttons.

---

## 6. Leak checks

### 6.1 Facts

- `WeakRef` / `FinalizationRegistry` tell us whether an object was collected, never why it is kept. Finalization callbacks are not guaranteed; `WeakRef.deref()` read in a later task after a GC is reliable.
- A page cannot force GC. **But the Command Line API `queryObjects()` does**: V8's `HeapProfiler::QueryObjects` runs `CollectAllAvailableGarbage(kHeapProfiler)` before walking the heap ("We should return accurate information about live objects, so we need to collect all garbage first", [`heap-profiler.cc`](https://chromium.googlesource.com/v8/v8/+/refs/heads/main/src/profiler/heap-profiler.cc)). Its result is not returned to the caller: `V8Console::queryObjectsCallback` sends it to the DevTools front end with a `queryObjects` hint ([`v8-console.cc`](https://chromium.googlesource.com/v8/v8/+/refs/heads/main/src/inspector/v8-console.cc)), so the Console prints the array. Calling it from `inspectedWindow.eval` with a fresh prototype that has no instances would force a full GC and print an empty array. Spike S1 confirms availability, the Console side effect and whether DevTools switches to the Console.
- Aurelia keeps some removed components on purpose: `if` caches its views (`cache: true` default, `if.ts:38`), the router can reuse components. Controller `state` is public and has `deactivated` (0b001000) and `disposed` (0b100000) bits (`controller.ts:1649-1655`); `Controller.prototype.dispose` is public. So **deactivated but not disposed** = "kept for reuse by Aurelia", **disposed and still in memory after GC** = a leak signal.
- First visits grow counts legitimately (route contexts cached with their subscriptions; `aurelia-capabilities.md` §14.4: `navigation-end` subscribers 6 → 9 on first visits, then flat). Only growth on a **repeated** round trip means something.
- DevTools itself keeps objects alive: values logged with "Log to console", Console references (`console-refs.ts`), `$0` in Elements.

### 6.2 What the check tracks (only while a check runs)

- In the existing `deactivate` wrapper and a new `dispose` wrapper (same `Controller` prototype): `WeakRef(controller)`, `WeakRef(host)`, name, id, time, disposed flag. No strong references, ever.
- Owner-stack attribution (§3.2) for: `window`/`document` `addEventListener`/`removeEventListener` (wrapper on `EventTarget.prototype` that returns at once unless `this` is `window` or `document`), `setInterval`/`clearInterval`, `EventAggregator.subscribe` (the pre-hook's subscribe recorder already keeps stacks), `ISignaler.addSignalListener`.
- For a disposed controller still in memory after GC, reasons found: listener on window/document still registered and added by it, interval started by it still running, event bus subscription created by it still in `eventLookup`, signal listener binding still in `signals`, bindings still `isBound`, host element detached but alive.
- Wrappers are installed at Start and restored at the end of the check (only if still ours).

### 6.3 Flow and exact copy (Memory tab)

Toolbar: `Take snapshot`, `Check for leaks`, `Collect garbage`, `Clear`.

`Take snapshot` adds a column to the counts table (`Snapshot 1`, `Snapshot 2`, …) with a `Change` column against the previous one (`+1`, `−3`, `same`).

`Check for leaks` opens a three-step guide in the tab (a visible stepper, not a dialog):

1. Heading `Check for leaks`. Text `Go to the page you want to start from, for example Home. Then press Start.` Button `Start`.
2. Text `Now open the view you want to check and come back to where you started. This first round trip fills Aurelia's caches, so it does not count. Press Next when you are back.` Buttons `Next`, `Cancel`.
3. Text `Do the same round trip once more, then press Check.` Buttons `Check`, `Cancel`.
   While checking: `Collecting garbage and counting…`.

Results:
- Nothing found: `No leaks found. Everything the second round trip removed was freed.`
- Found: heading `<n> removed components are still in memory`, then one row per component name: `user-detail ×2 · removed 12 s ago · still in memory after garbage collection`, with reasons underneath:
  - `Still listening on window for "resize" (added in attached())`
  - `Event bus subscription to "user:changed" was not disposed (added in binding())`
  - `Interval still running (started in attached())`
  - `4 bindings are still bound`
  - `No reason found. Something else still refers to it; use Chrome's Memory panel to find what.`
  Row buttons: `Open in Sources`, `Log to console` (title `Logging keeps the component in memory until you clear the Console.`).
- Growth: `Event bus subscriptions: 9 → 10 on the second round trip.` (only measures that grew between step 2 and step 3).
- Collapsed group: `Kept for reuse by Aurelia (<n>). These are expected: cached if views and reused route components.`
- Always under the results: `Objects you logged to the Console or selected in Elements stay in memory until you clear the Console or select another element.`

If spike S1 fails (no GC from the extension), step 3 and `Collect garbage` change to: `The extension cannot run garbage collection. Press Collect garbage (trash can icon) in Chrome's Memory panel, then press Check.` and the result rows read `still in memory <n> s after removal` instead of `after garbage collection`. `Collect garbage` is then not shown.

`Collect garbage` title (S1 success): `Runs a full garbage collection. DevTools prints an empty list in the Console.` (adjusted to what S1 shows).

---

## 7. Aurelia 1, overhead, pre-hook

| Feature | Aurelia 2 (round 11) | Aurelia 1 |
|---|---|---|
| Waterfall: activations, phases, router hooks, compile/render | yes | round 12 (v1 `bind`/`attached`/`detached`/`unbind` and router `canActivate`/`activate`/`canDeactivate`/`deactivate` on view-model prototypes) |
| Requests + timing | yes | round 12 (framework-agnostic, but useless without v1 owners) |
| Memory counts | yes | `DOM nodes in the app`, `Window and document listeners`, `Page memory` work in round 11; component counts round 12 |
| Leak check | yes | round 12 |

Overhead:
- **Off**: the existing one flag check per wrapped call. View-model, fetch, XHR, listener and interval wrappers are not installed while off (restored at Stop / end of check), so they cost nothing.
- **Recording**: per hook call ≤ 2 `now()` + 1 allocation + 1 push/pop; per request 1 record + 1 Resource Timing entry; per activity one timer. Snapshot stays ≤ 4 MB (same caps).
- **Leak check armed**: one `WeakRef` pair per deactivated custom element, one identity check per `addEventListener` call on any target, one map entry per interval.
- **Pre-hook: no change** (156 bytes left). Early capture goes through `Reload and profile`.

---

## 8. Round 11 plan (build order)

Each item is one session. Items 1-3 are the waterfall, 4 the Timeline link, 5-6 memory and leaks. 5 can run in parallel with 2-4.

### R11-1 `profiler-activities` (hook)
Activities replace frames; view-model hook spans (lifecycle and router); `Rendering.compile/render` spans; navigation spans from the publish tap; owner stack; snapshot v3 with `timeOrigin`; restore-on-stop; `lifecycleHookSource` unwraps and accepts router hook names.
Acceptance:
- [unit] a fake controller whose `binding` returns a promise settling after 30 ms gives a `hook` span `binding` with `waiting: 30` nested in its `activate` span.
- [unit] after Stop, `Proto.prototype.binding` is the original function again; a prototype re-wrapped by someone else keeps their wrapper.
- [unit] `loading()` on a routed view model gives a `router-hook` span under the navigation span with the path as label.
- [unit] two clicks 500 ms apart give two activities; a hook waiting 300 ms keeps its activity open; 30 s cut sets `cut: true`.
- [unit] 1,000 wrapped calls with profiling off read no clock and store nothing.
- [e2e] Open in Sources on a hook still opens the user's `loading` source while recording.

### R11-2 `profiler-requests` (hook)
`fetch`, XHR, `HttpClient.prototype.fetch` wrappers while recording; `PerformanceObserver` join; `by` from the owner stack; fixture adds a `loading()` that fetches `/users/1.json`.
Acceptance:
- [unit] `fetch` called synchronously inside `loading()` gets `by: { how: 'in' }` for that span.
- [unit] a request with a Resource Timing match uses `responseEnd`; a cross-origin entry with zero `requestStart` gets `timing: 'hidden'`.
- [unit] after Stop `window.fetch` is the original.
- [e2e] Reload and profile on `/users/1` shows `GET /users/1.json` under `user-detail loading()` with `started in user-detail loading()`.

### R11-3 `profiler-waterfall` (panel)
Activities list, Waterfall tree, legend toggles, zoom buttons, row cap, detail lines per kind, Ranked columns `Own time`, `Waiting`, `Requests`; Flame graph and frame strip removed; tokens `--wf-*` light and dark; antora `profiler.adoc` rewritten, screenshot regenerated.
Acceptance:
- [unit] Down then Right on a collapsed activation expands it; the detail line reads exactly as §3.5.
- [unit] pressing `Requests` in the legend hides request rows and sets `aria-pressed="false"`.
- [unit] `Fit` after `Zoom in` restores the full range; the selected row stays in view.
- [e2e] Record, click `+`, Stop: the activity `click → increment()` is listed and the waterfall shows `counter` updates.
- Copy: `Waterfall`, `Ranked`, `Activities`, `Zoom in`, `Zoom out`, `Fit`, `Show 500 more`, legend words and states as in §3.5.

### R11-4 `profiler-timeline-links` (panel + hook)
Remove the Timeline Lifecycle layer (layer chip, `rec.lifecycle`, settings, spec); `Show in Timeline` from activities and navigation rows; `Show in Profiler` on Timeline rows covered by the shown profile; `Reload and profile` button (`aria-label` "Reload and profile", title `Reload the page and record from the start`).
Acceptance:
- [unit] the Timeline layer list no longer contains Lifecycle; old saved settings with `lifecycle` load without error.
- [unit] a Timeline navigation row at `t` inside the profile shows `Show in Profiler`; outside it shows nothing.
- [e2e] Reload and profile on the v2 fixture lists a first activity `Navigation to /` containing `app` activate.

### R11-5 `memory-counts` (hook + panel)
New Memory tab (or Profiler mode, ASK USER 3): `Take snapshot`, counts table with `Change`, `Page memory` when isolated, `Clear`; `getEventListeners` passed in from the eval string.
Acceptance:
- [unit] two snapshots with one more `user-card` show `+1` on `Components on the page`.
- [unit] on a non-isolated page the table has no `Page memory` row and shows the note from §5.2.
- [e2e] on the v1 fixture the tab shows `DOM nodes in the app` and `Window and document listeners` and the heading `Component counts need Aurelia 2` with `Show in Timeline`.

### R11-6 `leak-check` (hook + panel)
`WeakRef` tracking on deactivate/dispose, owner attribution for window/document listeners, intervals, event bus subscriptions and signal listeners while armed; `Collect garbage` through `queryObjects` (or the fallback copy); the three-step guide and results copy from §6.3; fixture `?leak` adds a component that adds a `resize` listener in `attached()` and never removes it, and one that subscribes to the event bus without disposing.
Acceptance:
- [unit] a disposed controller whose `WeakRef` still derefs after the GC call is listed; a deactivated, not disposed one is in `Kept for reuse by Aurelia`.
- [unit] a `resize` listener added inside a wrapped `attached()` and not removed is reported with `(added in attached())`.
- [unit] the hook holds no strong reference to a tracked controller (test with a fake `WeakRef`).
- [e2e] `?leak`: Start, round trip, Next, round trip, Check reports `leaky-panel` with `Still listening on window for "resize" (added in attached())`; without `?leak` it reports `No leaks found.`

---

## 9. Round 12

- Aurelia 1: waterfall (v1 view-model hooks and router hooks), requests, component counts, leak check.
- Performance track: hook, router-hook and request spans in Chrome's Performance panel.
- Export, import and compare profiles (backlog 34 leftovers).
- Fetch body time (`Response.prototype.json/text` while recording) so a request bar ends when the data was read.
- Attribution across `await`: adopt `AsyncContext` when it ships; until then `setTimeout`/`queueMicrotask` owner propagation only if users ask.
- Long Animation Frames correlation (`long-animation-frame` entries with script attribution) to explain jank inside an activity.
- Drag-to-zoom on the ruler; re-layout on panel resize.

---

## 10. Risks and spikes to run first

| # | Spike | Why it matters | Fallback |
|---|---|---|---|
| S1 | `queryObjects(fresh.prototype)` from `inspectedWindow.eval`: available, forces GC (a `WeakRef` to a dropped object derefs to `undefined` in the next eval), what the Console shows, whether DevTools switches panels | the leak check's honesty ("after garbage collection") | manual Memory-panel instruction (§6.3) |
| S2 | `getEventListeners(window)` passed into a hook call from `inspectedWindow.eval` | exact listener counts | count only listeners added while a check runs |
| S3 | find a live `HttpClient` without resolving; Resource Timing join with interceptors | fetch-client attribution after app start | `Reload and profile` only |
| S4 | view-model prototype wrap and restore with Vite HMR, inherited hooks, decorators, arrow-field hooks; Open in Sources unwrap | phases are the core of the waterfall | activation-level spans only (today) |
| S5 | activity closing on the fixture (`?slow`, user-detail with a fetch, a polling timer) | activities that never close or split | tune the quiet time; 30 s cut |

Risks:
- Patching user prototypes and `window.fetch` is visible to the app while recording (`fetch.toString()`, identity checks). Mitigation: only while recording, restored at Stop, documented.
- Owner attribution is synchronous only: a request after the first `await` inside a hook is "probably" or "not started by a component hook". The copy says so; never shown as certain.
- `EventTarget.prototype.addEventListener` wrap is hot; it is installed only while a leak check runs.
- DevTools' own references keep components alive; the result copy says so.
- Removing the Timeline Lifecycle layer changes a shipped surface; its e2e and settings migration are in R11-4.

---

## 11. ASK USER (defaults in bold)

1. Replace the Flame graph with the Waterfall, keeping Ranked? **Yes, replace.**
2. Remove the Timeline's Lifecycle layer, so component durations live only in the Profiler (with links both ways)? **Yes.**
3. Memory and the leak check: a separate **Memory** tab next to the Profiler, or a Timing/Memory switch inside the Profiler? **Separate Memory tab.**
4. If spike S1 shows that `Collect garbage` prints one empty list in the Console, ship it with that said in its title? **Yes.**
5. Show Chrome's rough heap figure (`performance.memory`, rounded, up to 20 minutes old)? **No; only Chrome's measured page memory on cross-origin isolated pages.**
6. Request labels: path only in rows, full URL with query in the detail line and Copy URL? **Yes.**
7. After Stop, select the longest activity or the last one? **Longest (as today).**
8. Aurelia 1 waterfall and leak check in round 12, after Aurelia 2? **Yes.**
