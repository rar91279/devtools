## Context

Audit file `audit-round-37.md` group A; code read on HEAD `bcc0544f`. The devtools-closed handler in `install.ts` already calls `stream.setStreaming(false)`, `profiler.drop()`, `leakCheck.cancel()`, `forceBranches.restoreAll()` and turns the message and store logs off. `overlay.ts` exports `highlight` and has `stopPicker`; `watch.ts` exports `unwatchComponent(id)` over its `watched` map; `property-watch.ts` keys entries by component in `components`.

## Goals / Non-Goals

**Goals:**
- After DevTools closes, no hook wrapper, watch, observer or overlay stays active that DevTools turned on.
- The debug-value lookup does not grow with selections or service polls.
- Recording never changes whether the app's handler runs.

**Non-Goals:**
- Audit 17, 19, 20 (backlog rows).
- Changing what the warnings layer records.

## Decisions

D1 (audit 1). In the devtools-closed handler add, each in its own `try`: `timeline.configure({ recording: false })`, an unwatch-all over `watch.ts` (`unwatchAll()` looping `unwatchComponent`), `propertyWatch.clearAll()` (restores every watched accessor and empties `components`), `overlay.stopPicker()` (exported) and `overlay.highlight(null)`. Unit test per call against the closed message.

D2 (audit 5). Wrap `resolveOverrideContextFromNode(node)` and the `getServiceState` body in `readRoot('<stable key>', …)` (`node#context`, `service#<name>`), the way `getComputedProperties` does. Unit test: two reads leave the lookup size unchanged.

D3 (audit 6). In `eventWrapper`, the profiler call, `recordEvent` and the track start move into a `try { … } catch {}` before the handler's own `try`; `spanEvent` runs in `finally` inside its own `try`. Unit test: a target whose `value` getter throws still runs the handler once and returns its result.

D4 (audit 11). `wrapConsoleWarn` is called when the warnings layer turns on (`timeline.configure` with warnings recording) and the returned restore runs when it turns off, on hook teardown and on DevTools close. Check in real Chrome whether Console source links of page warnings point at the page (not `hook.js`) before and after; record in Results.

D5 (audit 18). `start()` begins with `if (profiler.on) return status();`. `requests.install()` disconnects an existing `observer` before creating one. Unit test: two starts give one observer and keep the first activities.

## Risks / Trade-offs

- D4 changes when the wrapper exists; a warning logged in the same task as turning recording on may be missed. Acceptable: the layer records from the moment it is on.
- D1 ends watches the user set; they were already invisible with DevTools closed, and the panel reloads its watch state on open (spec "Watches end when DevTools closes").

## Results

- Commits: `99caabbf` (D5), `1a565375` (D3), `4c51473e` (D1, D2, D4), `2a5b0ce0` (specs and docs).
- D1: `watch.ts` `unwatchAll` and `property-watch.ts` `clearAll` loop the existing per-id calls. The close handler also calls `configureTimeline({ recording: false })`, `overlay.stopPicker()` and `overlay.highlight(null)`. The overlay keeps its host element hidden (`display:none`), so the overlay scenario says hidden rather than removed. Tests: `tests/hook-devtools-closed.spec.ts` (4 close tests, all failed before).
- D2: roots `node#context` and `service#<containerId>#<name>`. Service values already had stable ids per owner and name, so the lookup did not grow for one singleton; the defect was `root: undefined` (never freed). The test checks both size and that every stored value has a root. The override context read grew by 4 entries per read before (44 after 10 reads), now 0.
- D3: profiler entry and row in one `try` before the handler, duration and `spanEvent` in their own `try` in `finally`.
- D4: `configureTimeline` in `install.ts` wraps after `timeline.configure` when `recordsWarnings`, restores when not; the armed Reload-and-record path and the close handler use it. A stale wrapper left under a page's own later wrapper stays inert (`restoreWarn !== restore`), so turning the layer on again never records a warning twice.
- Real Chrome (CDP `Runtime.consoleAPICalled`, Warn button, both fixtures, throwaway probe): layer off, top frame is the app (`warn@…/dist/app.js` on Aurelia 1, `warnTwice@…/assets/index-*.js` on Aurelia 2); layer on, top frame is the hook's wrapper (no URL, a VM script) and the app is the next frame. Before this change the wrapper frame was on top whenever DevTools had been opened. The guide and Antora Timeline page say so.
- D5: `start()` returns `status()` while recording; `requests.install()` calls `observer?.disconnect()` first.
- Unit: the 16 touched hook spec files, 447 pass. E2E: Aurelia 1 (`aurelia1-devtools` picker, Timeline, warnings, Profiler, plugin watch) 10/10; then `timeline`, `property-watch`, `property-watch-devtools`, `watch-nested-paths-devtools`, `watched-changes-timeline-devtools`, `overlay`, `profiler`, `profiler-devtools`, `profiler-hook`, `profiler-requests-on-track` on both fixtures 84 passed, 2 skipped.
- `HOOK_MEASURE=1` x3: install 20.0-20.3 ms (v2) and 20.1-20.4 ms (v1); 500 clicks idle 4.4-4.8 / 2.8-3.0 ms, Timeline 7.3-8.2 / 6.0-6.4 ms, Profiler 4.6-4.8 / 3.0-3.1 ms (v2 / v1). No cost rise.
- Sizes after `bun run build`: hook.js 236319 bytes (under 249,800), prehook.js 3753 bytes (at most 3840).
