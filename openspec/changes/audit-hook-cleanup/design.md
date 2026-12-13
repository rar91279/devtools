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

(filled during the build)
