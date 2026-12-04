# Design

## Context

- `src/hook/timeline.ts` wraps `Controller.prototype.activate`/`deactivate` once (`lifecycleWrapper`). The wrapper returns the original result, handles promises without changing them, and is gated by `gate.lifecycle || deps.onError`. It already feeds Timeline rows and the Performance track (`spanLifecycle`).
- `src/hook/updates.ts` wraps `updateTarget` on binding prototypes behind a module-level `record` callback (null while off) and maps bindings to their owning component through `binding-owners.ts`.
- Spans can be async: `activate` returns a promise when a child or a hook awaits. Wall time therefore includes awaited work (data loading in `loading`/`binding`).
- Contracts live in `docs/team/architecture.md` §4; pull methods return `{ error }` instead of throwing (§4.1 eval rules).

## Goals / Non-Goals

**Goals:** a recording the user starts and stops in the panel; per frame, a flame graph of activations and a ranked list of the most expensive components including update time; zero extra cost while not recording.

**Non-Goals:** v1, export, compare, CPU sampling, per-binding detail, live views while recording.

## Decisions

**D1 Pull only.** `startProfiling()` arms, `stopProfiling()` returns the whole `ProfileSnapshot` once. While recording, the tab polls `getProfilingStatus()` once per second, only while the tab is visible, to show the frame count and catch the auto-stop. No stream events: a profile is read once, and pushing spans would compete with the app for the main thread.

**D2 Sources.** Spans come from the existing lifecycle wrapper: its gate becomes `gate.lifecycle || deps.onError || profiler.on`; when `profiler.on`, it takes one `now()` before and calls `profiler.span(controller, hook, start, now())` when the call or its promise settles. Only `vmKind === 'customElement'` (same rule as the Timeline). Parent = nearest custom element ancestor through `controller.parent`, id from `getInstanceId`. Updates come from the `updateTarget` wrapper: when `profiler.on`, it takes `now()` around `orig` and calls `profiler.update(binding, ms)`; the owner is resolved at stop time through `binding-owners` (`componentOf`), not per call.

**D3 Frames.** A frame starts at the first record after an idle period and closes on the next `requestAnimationFrame` callback; one `raf` is scheduled per frame, none while idle. A span belongs to the frame in which it started. Async spans that settle in a later frame keep their start frame and their full duration, and are marked `async: true` when they end after their frame closed.

**D4 Caps.** 500 frames or 20,000 spans, whichever comes first: recording stops and `truncated: true`. Update stats are aggregated per component per frame, so they do not count against the span cap.

**D5 Cost.** While off: one boolean check per wrapped call (existing). While on: two `now()` calls and one small object per span; two `now()` calls and a map increment per update. The snapshot is built at stop time.

**D6 Pure helpers in `src/shared/profile.ts`.** `selfTime(spans)` (total minus the union of direct children's intervals, clamped at 0), `rankFrame(frame)` (per component: self span time + update time, sorted descending), `layoutFlame(frame, width)` (depth from parent chain, x and width from start/end, spans narrower than 1 px merged into one "N small spans" bar per depth). The tab and the unit tests use them; no DOM.

**D7 UI.** A new tab component; SVG drawn with Aurelia `repeat` over layout data (no imperative DOM). Accessibility: the frame strip is a `role=listbox` with options; the flame graph is a `role=list` of bars in depth-first order with roving tabindex (Up/Down = previous/next, Enter = select); the ranked chart is a `role=listbox`. Every bar has a text label for its accessible name; colour is never the only signal.

**D8 Colours.** Activate bars use `--layer-lifecycle`, deactivate bars the same with a hatched pattern, update time in the ranked chart uses `--layer-events`, the selected bar gets the `--accent` outline. No new tokens unless the token contrast test fails on a bar label, in which case one `--profiler-bar-text` token is added to both themes.

**D9 Navigation.** "Show in Components" calls the shell's existing `selectComponent(componentId)` and switches to the Components tab. If the component is gone (`getComponentTreeV2` no longer has the id) the button is disabled with the title "This component is no longer on the page.".

**D10 DevTools closed.** The hook's devtools-closed listener (architecture §5) also calls `profiler.stop()` and drops the data.

## Contracts (`src/shared/types.ts`, block `// profiler-tab`)

```ts
export interface ProfileSpan { componentId: string; name: string; hook: 'activate' | 'deactivate'; start: number; end: number; parentId: string | null; async?: true }
export interface ProfileUpdate { componentId: string; name: string; count: number; time: number; start: number }
export interface ProfileFrame { index: number; start: number; end: number; spans: ProfileSpan[]; updates: ProfileUpdate[] }
export interface ProfileSnapshot { version: 2; startedAt: number; stoppedAt: number; truncated: boolean; frames: ProfileFrame[] }
export interface ProfilingStatus { recording: boolean; frames: number; spans: number; truncated: boolean }
```

Hook methods (optional on `AureliaHooks`): `startProfiling(): ProfilingStatus | { error: string }` (`{ error: 'unsupported' }` on Aurelia 1), `stopProfiling(): ProfileSnapshot | { error: string }`, `getProfilingStatus(): ProfilingStatus`. Debug host: same three, through the existing `callHook` helper.

## Changes made while building

- **Update bars in the flame graph.** The acceptance scenario (two counter increments, then a `counter` bar) records no activation at all: an increment only updates bindings. `ProfileUpdate` therefore carries `start` (the first update of the component in the frame), and `layoutFlame` draws each component's updates as one "update" bar from that start, as wide as the total update time, under the component's own span when it has one and on the top row otherwise. The e2e checks for "counter update <ms> ms".
- **Auto-stopped recordings.** After a cap stops the recording, the next `stopProfiling()` still returns the profile, once, so the tab can show it; only when there is nothing to return does it answer `{ error: 'not recording' }`.
- **SVG budget.** Beyond merging spans under 1 px, `layoutFlame` keeps at most 1,900 drawn bars (the widest) and merges the rest into the per-row "small spans" bar, so overlapping siblings cannot exceed about 2,000 nodes.
- **Bars as nested `<svg>`.** Each bar is a nested `<svg>` positioned in percent, so its text is clipped to the bar and the graph follows the panel width without re-layout; the 1 px merge uses the width measured at Stop.
- **Live region.** The recording text uses `role=status` instead of a second `aria-live` element, so the panel keeps one `aria-live` announcer.

## Data flow

Page: lifecycle and `updateTarget` wrappers -> `profiler` ring -> `stopProfiling()` snapshot (sanitized, JSON). Debug host: `inspectedWindow.eval` pull. UI: `ProfilerTab` -> `profile.ts` helpers -> SVG.

## Aurelia 1 vs 2

Aurelia 2 only. On Aurelia 1 the tab shows the state notice "Not supported in this version" and Record is not rendered.

## Performance budget

| Item | Budget | Check |
|---|---|---|
| Cost while not recording | one flag check per wrapped call | unit: 1,000 calls, no `now()` from the profiler |
| Cost while recording | ≤ 2 `now()` + 1 allocation per span | unit spy |
| Snapshot size at the cap | ≤ 4 MB JSON | unit on a generated 20,000-span profile |
| Stop to first paint, 500 frames | ≤ 200 ms | unit timing of the helpers (CI bound 500 ms) + e2e |
| SVG nodes per view | ≤ 2,000 (merge spans < 1 px) | unit on `layoutFlame` |

## Risks / Trade-offs

- [Wall time includes awaited work] -> the detail line says "wall time"; the user guide explains that `activate` of a component that awaits data includes the wait. Answered by the user 2026-12-04: show awaited time separately. The lifecycle wrapper reads the profiler clock when a hook returns a promise; the span carries `awaited` (return to settle). The flame bar draws it as a dashed segment at its end, the detail lines add "awaited <ms> ms", Ranked gets an Awaited column, and self time stops where the awaiting starts.
- [The wrapper is shared with the Timeline and the Performance track] -> the gate is extended, not replaced; the existing "flag-only cost" tests stay and a profiler case is added.
- [Update timing adds `now()` around every `updateTarget` while recording] -> only while recording, and the recording is user-started with a visible "Recording…" state.
- [Frames from `raf` stall in background tabs] -> a frame also closes after 100 ms by `setTimeout` when `raf` has not fired.

## Open Questions

None blocking. Recording from page start is left for a later change on top of Reload and record.
