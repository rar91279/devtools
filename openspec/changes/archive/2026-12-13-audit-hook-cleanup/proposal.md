## Why

A read-only audit (2026-12-13, group A) found hook state that outlives its use:
- Audit 1: the devtools-closed handler (`src/hook/install.ts`, `listen(window, 'message', …)`) stops the stream, profiler, leak check and logs, but leaves Timeline recording on, the live watches (`watch.ts` `watched`), the Log/Break watches (`property-watch.ts` `components`, whose closures hold controllers) and the overlay picker or highlight on the page.
- Audit 5: debug values created outside `readRoot` get `root: undefined` and are never freed (`debug-values.ts`). `getOverrideContextForNode` runs on every Elements selection and `getServiceState` is polled every 2 s, so the lookup grows for as long as DevTools is open.
- Audit 6: the Timeline event wrapper records before its `try` (`timeline.ts` `eventWrapper`); a throwing `target.value` getter skips the app's handler.
- Audit 11: the `console.warn` wrapper is installed for good at hook install (`install.ts`, `warnings.ts`), so every page warning passes through the hook even when the warnings layer is off.
- Audit 18: `profiler.start()` has no running guard (`profiler.ts`); a second start resets the recording and leaks a resource `PerformanceObserver` (`requests.ts` `install`).

Roadmap feature id: `audit-hook-cleanup` (roadmap "Next: round 37", item 1). Dependencies: none.

## What Changes

- DevTools close also stops Timeline recording, ends every live and Log/Break watch, stops the picker and clears the highlight.
- `getOverrideContextForNode` and `getServiceState` build their values inside `readRoot`, so the next read frees them.
- The event wrapper runs the app's handler even when recording the row throws.
- The `console.warn` wrapper is installed only while the warnings layer records, and removed on stop and on DevTools close.
- `profiler.start()` while recording returns the status and changes nothing; `requests.install()` disconnects an earlier observer.

Aurelia 1 first in every e2e check; all hook code is shared by both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: recording stops on DevTools close; the event handler runs when recording throws; the warn wrapper only while warnings record.
- `property-watch-and-break`: watches end on DevTools close.
- `component-overlay`: the picker and highlight end on DevTools close.
- `component-inspector`: selection and service reads free their debug values.
- `profiler-recording`: start while recording changes nothing.

## Impact

`src/hook/install.ts`, `src/hook/watch.ts`, `src/hook/property-watch.ts`, `src/hook/overlay.ts`, `src/hook/debug-values.ts` callers, `src/hook/timeline.ts`, `src/hook/warnings.ts`, `src/hook/profiler.ts`, `src/hook/requests.ts` and their unit specs. `hook.js` stays under the 249,800-byte bar. No pre-hook byte, permission, manifest or dependency change.
