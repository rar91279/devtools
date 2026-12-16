## Why

Round 51 item 8, added and approved by the user on 2026-12-15: "Add Flamegraph to memory tab", meaning allocation stacks, without `chrome.debugger`. Decided with the user: a Memory tab flame graph of where Aurelia objects are created. Roadmap "Next: round 51", order 5 (after the user-reported bugs). Depends on the Memory tab (`memory-tab`), the stack parser (`src/shared/stack.ts`), the origin stack helpers (`src/hook/origins.ts` `trimStack`) and the patch helpers (`src/hook/patch.ts`); the creation points are the ones Profiler and Check for leaks already wrap (`Controller.$el` in `src/hook/profiler.ts:400-405` and `src/hook/leaks.ts:245-248`).

Chrome's own heap tools (Memory panel "Allocation sampling") need the DevTools protocol, which an extension can reach only through `chrome.debugger` (excluded). What the hook can do without it: capture the JS stack (`new Error().stack`) where Aurelia creates its own objects. That answers "which code creates so many bindings / views / subscriptions" for Aurelia objects only, not the whole heap.

## What Changes

- Memory toolbar: "Record creations" (a record toggle like the Timeline's). While on, the hook samples Aurelia object creations of four kinds, components (custom elements and attributes), views, bindings and subscriptions, on Aurelia 1 and 2, recording 1 in 10 per kind with a stack, counting every creation exactly. Caps: 2000 distinct stacks and 20 000 samples, then sampling stops and the tab says so; a stack keeps at most 32 frames. Off: one flag check per creation, nothing kept.
- Stop shows a flame graph: stacks merged from the outermost frame, width = sampled creations, one colour per kind, a kind filter (All, Components, Views, Bindings, Subscriptions), hover title with frame, count and share, click selects a frame and shows "Sources" and "Editor" buttons (the shared `nav-action` style) for its site. Framework frames are dimmed; "Hide framework frames" merges them away (on by default).
- The tab and the guide say: "Where Aurelia creates components, views, bindings and subscriptions, sampled 1 in 10 while recording. Not the whole JavaScript heap: for that use Chrome's Memory panel, Allocation sampling."
- No `chrome.debugger`, no JS Self-Profiling API, no new permission or dependency; the pre-hook is unchanged.

## Capabilities

### Modified Capabilities
- `memory-tab`: Record creations, flame graph, kind filter, frame links, scope note.
- `memory-inspection`: hook creation sampling contract.

## Impact

New: `src/hook/creations.ts` (sampler, wired in `install.ts`), `src/panel/tabs/creation-flame.ts|html|css` (panel-only element, registered in `src/panel/main.ts`), merge function in `src/shared/` or next to the element (pure, unit-tested). Changed: `memory-tab.ts|html|css`, `sidebar-debug-host.ts` (start, stop, read), `src/shared/types.ts` (`CreationSample`, `CreationRecording`), `e2e/tests/hook-size.spec.ts` (`HOOK_MEASURE` line), user guide and Antora `memory.adoc`. v1: supported with the v1 creation points (full parity). `build/hook.js` grows; the hook-size check records the new size.
