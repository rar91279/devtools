## Context

Read on HEAD `bd8eff84`. `build/hook.js` 253,792 of 260,000.

- `src/hook/updates.ts`: `onUpdate` keeps a ring of the last 20 writes per component (`recent`, with `value` / `previous` held: primitives as they are, strings cut at 200, objects weakly); `draw()` runs once per animation frame, emits `update-counts` and draws outlines for the changed components (`dirty`, `fresh` per frame). It runs only while Track updates is on (`enable`), on Aurelia 1 and 2.
- `wrapUpdateTarget`: while `profiling` is set (the Profiler records), each write is timed with `p.begin()` / `p.update(this, start)`.
- `src/hook/performance-track.ts`: `span(track, name, start, end, { color, tooltip, properties })`; `track.on` follows the Performance setting.
- Hide values: the hook knows the pattern only inside `installAgentTools` (`setHideKeys`, `secret`).
- Prototype (reverted): one Updates span per changed component in `draw()` plus the outline time: `hook.js` 254,432 (+640).

## Verify first

1. Track updates off and the Performance setting on: no Updates entry and no new patch (the highlighter is not enabled by the Performance setting).
2. `describe(binding)` gives `expression` and `target` for v1 and v2 bindings, also for text interpolation (`text`); use them as the property name.
3. The time added per write is `deps.now() - start` from the same `begin()` the profiler uses, so no second clock read per write.
4. Measure `build/hook.js` after D1-D4: at most +800.

## Decisions

**D1 Track.** `TrackName` adds `Updates`. In `draw()`, when `track.on`, one `span('Updates', '<name> ×<fresh>', t, t, …)` per changed component (zero width at the frame time; the writes happened in the task before), colour `tertiary`, tooltip `<name>: N updates`. Properties: `component`, `id`, `cause` (label, when present), then the component's writes of this frame, newest last, at most 10, as `<expression> → <target>` → `old → new` (or `new` when there is no earlier write). Property names repeat when the same binding wrote twice: suffix ` (2)`.

**D2 Masking.** One Hide values pattern for the hook: `setHideKeys` sets it, agent tools and the Updates track read it (the smallest way: `installAgentTools` exposes a getter, or the pattern moves to `install.ts`). A write whose expression's last name or whose target property matches shows `[hidden]` as its value.

**D3 Outline time.** While `profiling` is set, `wrapUpdateTarget` adds each write's time to a per-frame map by component; `drawBox` appends ` · <t.toFixed(1)> ms` after `×N` when the sum is present; `draw()` clears the map. No timing while the Profiler is idle.

**D4 Spec text.** "No values in entries" becomes: entries carry no values, except Updates entries, which carry the masked previews the Updates section already shows (at most 60 characters each).

## Departures (developer, 2026-12-21)

- D1 keys are numbered (`1. count → text`) instead of suffixed with ` (2)`, and the tooltip repeats the entry name instead of `<name>: N updates`: both cut bytes (no loop, one string) and numbering also shows the order. `build/hook.js` 253,840 to 254,636 (+796 on the item's start, +844 on `bd8eff84`).
- D2: `installAgentTools` returns `hideKeys()`; the highlighter takes `secret: () => agent.hideKeys()`. A write is masked when any word of its expression or target matches, so anchored patterns such as `^token$` work too.
- D3: `profiler.update()` returns the write's time (0 while idle); the summed map is module-level next to the other two gates.

## Not done

- Updates entries from the Performance setting alone (would patch every binding write while DevTools is open without Track updates): ASK USER, default no.
- Changed bindables on the Components activate entries: an activation is not an update; the Updates track carries the writes.
- Render or layout time per component: Aurelia has no render phase; the browser's own tracks show layout and paint.
