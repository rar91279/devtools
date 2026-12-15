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

**D4 Memory tab.** Toolbar: "Record creations" toggle (`aria-pressed`, `data-icon="record"`), disabled while Check for leaks is open. Below the counts table a section "Where objects are created" with the scope note, totals ("312 bindings created, 31 sampled"), the kind filter (segmented `text-btn`s with `aria-pressed`), "Hide framework frames" checkbox and the graph. Recording state is not kept across a page reload (the hook is new); the tab says "Recording stopped: page reloaded" like the picker.

**D5 Cost.** `HOOK_MEASURE=1` gains "Record creations" on both fixtures: the click-test cost (median of runs) with recording on vs off, and the install time unchanged (no patch at install). Target: recording on adds at most 2 ms to the click test median; off adds nothing measurable. If the target fails, the rate goes to 1 in 20 and the result is recorded.

## Risks

- Aurelia 1 binding creation has no single public point; if no stable shape exists, bindings on v1 are counted from `View.prototype.bind` (bindings per view) with the view's creation stack, and the note says so. Recorded in Results; parity is the goal.
- Stacks of production builds without source maps show minified names; frame links still open Sources at the site.

## Results

(filled by the developer)
