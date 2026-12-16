## Context

Contracts: architecture section 4 (pull through `inspectedWindow.eval`; the hook survives mangling: creation points found by shape and public API, never private names). New `types.ts` additions:

```ts
type CreationKind = 'component' | 'view' | 'binding' | 'subscription';
interface CreationStack { kind: CreationKind; stack: string; count: number }
interface CreationRecording { on: boolean; rate: number; totals: Record<CreationKind, number>; sampled: number; stacks: CreationStack[]; capped: boolean; unavailable: CreationKind[] }
```

Hook methods: `startCreations()`, `stopCreations()`, `getCreations(): CreationRecording | HookCallError`.

## Decisions

**D1 Creation points (wrapped once, gated by one flag).**
- Aurelia 2: components `Controller.$el` and `Controller.$attr` (static, as Profiler and leaks find them); views `Controller.$view`; bindings `Controller.prototype.addBinding` (each binding a renderer creates is added there); subscriptions the `subscribe` of the subscriber record prototype found by shape from a live observer's `subs` (the first property observer of a binding), and `EventAggregator.prototype.subscribe` (found as the Timeline finds `publish`).
- Aurelia 1: components `HtmlBehaviorResource.prototype.create` (found from a controller's `behavior`), views `ViewFactory.prototype.create` (found from the root controller's `viewFactory`), bindings the `createBinding` of the binding expression prototypes (`BindingExpression`, `ListenerExpression`, `CallExpression`, `InterpolationBindingExpression`, found by shape from the instructions of that view factory; the spike in task 1.1 records the shapes), subscriptions `addSubscriber` of observer prototypes found from a binding's observers, and `EventAggregator.prototype.subscribe`.
- A point not found is reported in `unavailable`; its kind is greyed in the filter with the title "Not found in this app". Patching happens on the first `startCreations()`, never at install, so idle cost is zero until first use.

**D2 Sampling.** Per kind an exact counter; every 10th creation per kind captures `new Error().stack` with `Error.stackTraceLimit` set to 33 for that call (restored in `finally`), trims the hook's own frames (`trimStack`), and counts it in a `Map<string, CreationStack>` keyed by kind + stack text. Caps: 2000 keys or 20 000 samples set `capped` and stop capturing (counters continue). `stopCreations` keeps the data until the next start; `getCreations` returns it. Rejected: sampling by time (bursts of bindings would be missed); capturing every creation (a repeat of 1000 rows makes thousands of stacks; at ~10-20 µs each that is visible).

**D3 Merge and flame graph (panel).** Pure `mergeCreations(stacks, { kind, hideFramework })` parses with `parseStack`, reverses to outermost-first, drops framework frames (`FRAMEWORK_URL`) when hidden, and builds a tree `{ name, site, count, byKind, children }`; rendering is an icicle (top-down, like Chrome's Performance flame chart) of absolutely positioned divs, one row per depth, width in percent of the root count, nodes under 0.5 % width merged into "…" to keep the DOM small (cap 2000 nodes). Panel-only element `creation-flame` with its own CSS. Keyboard: the graph is a `tree` role with arrow keys (same pattern as the profiler waterfall). Frame actions: `nav-action kind="sources"` and `kind="editor"` call the existing `openSourceSite` / editor site paths used by `stack-trace`.

**D4 Memory tab.** Toolbar: "Record creations" toggle (`aria-pressed`, `data-icon="record"`), disabled while Check for leaks is open; Check for leaks is disabled while a recording runs. Below the counts table a section "Where objects are created" with the scope note, totals ("312 bindings created, 31 sampled"), the kind filter (segmented `text-btn`s with `aria-pressed`), "Hide framework frames" checkbox and the graph. Recording state is not kept across a page reload (the hook is new); the tab says "Recording stopped: page reloaded" like the picker.

**D5 Cost.** `HOOK_MEASURE=1` gains "Record creations" on both fixtures: the click-test cost (median of runs) with recording on vs off, and the install time unchanged (no patch at install). Target: recording on adds at most 2 ms to the click test median; off adds nothing measurable. If the target fails, the rate goes to 1 in 20 and the result is recorded.

## Risks

- Aurelia 1 binding creation has no single public point; if no stable shape exists, bindings on v1 are counted from `View.prototype.bind` (bindings per view) with the view's creation stack, and the note says so. Recorded in Results; parity is the goal.
- Stacks of production builds without source maps show minified names; frame links still open Sources at the site.

## Results

**Spike (task 1.1), creation points found on the built fixtures.** Both e2e fixtures (v2 production build on 4192, v1 webpack bundle on 4175) report no kind in `unavailable`. Found by shape and public API only:
- Aurelia 2: `Controller.$el`, `$attr`, `$view` (statics of the root controller's constructor), `addBinding` (method owner of the root controller), the subscriber record's `add` (owner of `getObserver({ value: 0 }, 'value').subs` from the registered `IObserverLocator`; counted only when it answers `true`), `subscribe` of the registered `IEventAggregator`.
- Aurelia 1: `create` of the root controller's `behavior` (HtmlBehaviorResource, elements and attributes), `create` of `root.view.viewFactory` (ViewFactory). Bindings: the design's fallback is used, not `createBinding` by shape: `aurelia-templating` creates every binding of a view inside `ViewFactory.create`, so the view's `bindings.length` is counted there with the view's stack, which is the same stack `createBinding` would show one frame deeper. Subscriptions: `addSubscriber` of the observer classes the locator (found by shape: `getObserver` + `getArrayObserver`) gives for a plain property, an array, a map, a set and an input value; observer classes not in that list (computed, expression, style) are not counted. `subscribe` of the event aggregator found by shape.

**Deviation from D1.** Patching still happens on the first start, never at install, but Stop restores every patch (`createPatches().restore()`), so after Stop nothing is left in the creation paths. A patch another wrapper (Profiler, leak check) installed on top keeps a pass-through with one flag check, as the spec now says.

**Cost (task 1.4).** `HOOK_MEASURE=1`, 3 runs, Playwright Chromium headless, median of 7 runs of 500 counter clicks, idle vs Record creations on:
- Aurelia 2: 4.9 / 5.6, 4.6 / 4.2, 4.8 / 3.6 ms
- Aurelia 1: 4.4 / 3.1, 3.4 / 2.7, 4.0 / 2.7 ms

The target (at most +2 ms on the click test) is met, so the rate stays 1 in 10. The counter click creates nothing, so the run also times 20 added users (median of 3, idle vs on): Aurelia 2 5.5 / 8.0, 4.7 / 7.2, 3.3 / 5.8 ms (about 0.1 ms per user card); Aurelia 1 3.4 / 8.1, 3.5 / 3.7, 2.5 / 3.8 ms (noisy). Install time is unchanged since nothing is patched at install.

**Hook size.** `build/hook.js` is 242.63 kB (gzip 85.10 kB) with this change. The pre-hook is unchanged at 3.74 kB.

**Limits seen.** Framework frames are recognised by URL (`FRAMEWORK_URL`); in a production bundle (the v2 and v1 fixtures, the docs build) Aurelia sits in the app's own file, so Hide framework frames hides nothing there; on a dev server (`node_modules/.vite/deps`) it works. Aurelia 1 renders a `repeat` change in a microtask, so stacks for added rows start in the framework (`MutationObserver` → `TaskQueue`), not in `addUser`; the v1 e2e therefore opens the `Repeat.insertView` frame, which Sources shows in `aurelia-templating-resources.js` through the source map.

**Tests.** Unit: `tests/hook-creations.spec.ts` (12), `tests/creation-flame.spec.ts` (12), `tests/memory-tab.spec.ts` (20), the creation case in `tests/sidebar-debug-host.spec.ts`. E2e: `e2e/tests/memory-creations-devtools.spec.ts` 4/4 (Record and stop, frame opens in Sources, v2 and v1), `memory-devtools.spec.ts` 4/4. Docs screenshots `memory`, `memory-dark`, `memory-leak-check` regenerated and `memory-creations` added, checked by eye.

**Manual checklist (all of the above was headless only), branded Chrome:**
- On the Aurelia 2 app (5173) and the Aurelia 1 app (4181): Memory › Record creations, add a few users, press it again. Totals above zero and a flame graph; no kind greyed.
- Select `App.addUser` (v2) and press Sources: Sources opens `app.ts` at `this.users.push`. Press Editor: your editor opens the same line (or Settings asks for the project folder).
- On the Vite dev server, Hide framework frames should leave out the `@aurelia` frames; turn it off and they come back dimmed.
- Reload the page while recording: the section says "Recording stopped: page reloaded".
