# Design

## Context

HEAD `10409a92` (names binding; `contentscript.ts`, `background.ts` and `devtools.ts` unchanged since `25bbcee5`).
- The content script forwards batches with `chrome.runtime.sendMessage({ type: 'au-devtools:events', batch })` (`contentscript.ts:107-117`, the call at :114).
- Receivers: the service worker (`background.ts:3`, reads only `aureliaDetected`); the devtools page (`devtools.ts:547-560`, `inspect-request` only); every panel and Elements pane (`sidebar-debug-host.ts:313`), which drop other tabs' and frames' batches (`onHookBatch` :554-556, `fromSelectedFrame` :533-541).
- Ports already held: the content script's `content-connection` (`contentscript.ts:8`, unused); the devtools page's `au-devtools-page:<tabId>` (`devtools.ts:11`, `background.ts:26-39`, used for DevTools-closed only).
- The page side (`window.postMessage`) stays: changing it needs a channel the pre-hook budget does not allow.

Contracts: the hook event stream (`docs/team/architecture.md` section 4). No `types.ts` change while measuring.

## Decisions

**D1 Measurement.** Opt-in e2e `STREAM_MEASURE=1`, headless, real DevTools in two windows. A test-side counting `chrome.runtime.onMessage` listener added over CDP in tab B's panel and pane targets; CPU time from CDP `Performance.getMetrics` `TaskDuration` on B's panel, pane and the service worker targets, read at 0 s and 60 s. Median of 3 runs per fixture. Numbers under Results.

**D2 Bar.** Build if B's panel plus pane exceed 50 ms CPU per minute, or the service worker 100 ms per minute. Otherwise stop after task 2; the backlog row gets the numbers and "measured below the bar with two DevTools windows" (closing waits on the user).

**D3 Build outline (past the bar only).**
- The content script posts batches on `content-connection`, unchanged.
- `background.ts` keeps `tabId -> devtools page port` from the `au-devtools-page:<tabId>` ports and forwards each batch with `{ frameId, url }` from `port.sender` to that tab's port only; no port, no forward.
- The devtools page delivers the batch to its panel and pane windows with a window event (as `deliverOpen` does) and handles `inspect-request` itself as today.
- `onHookBatch` takes `{ frameId, url }` from the message instead of `sender`.
- One path, no fallback. The first build task checks that a service worker restart re-registers the tab when the devtools page's lifetime port reconnects.

## Risks / Trade-offs

- [`TaskDuration` may not isolate B's pages] Then B's counts of deliveries decide alone, and the numbers say so.
- [If built: every streaming feature rides this path] Full streaming e2e set on both fixtures, v1 three times; the soak's panel heap within run noise.

## Results

Measured 2026-12-12 on `f5ad4573` with `STREAM_MEASURE=1 bun x playwright test --config=e2e/playwright.config.ts stream-measure` (`e2e/tests/stream-measure-devtools.spec.ts`): headless, two tabs in one browser, each with real DevTools; tab B on `/` with its Elements pane and then the Aurelia panel shown; tab A on `?soak` with Track updates on and the Timeline recording. 60 s, 3 runs per fixture, values per minute.

Change from D1: `Performance.getMetrics` `TaskDuration` cannot isolate B. All extension pages of both windows share one renderer thread, so every target reported the same ~10 s per minute (the first risk). Instead one CPU profile of that thread (200 µs sampling) is split by script: a sample counts for a page when one of that page's scripts (`Debugger.scriptParsed` on its own target) is on the stack. The service worker has its own thread and is profiled whole. Native message deserialization runs outside page scripts, so the spec also parses B's received messages once as JSON in B's panel, doubled for panel and pane, as a stand-in for it.

| Per minute, median of 3 | Aurelia 2 | Aurelia 1 |
| --- | --- | --- |
| Batches A sends (A's panel deliveries) | 462 | 462 |
| Deliveries to B's panel plus pane | 924 | 924 |
| Mean batch size (JSON) | 2 145 bytes | 3 039 bytes |
| B's panel script time | 1.0 ms (0.5-2.1) | 0.6 ms (0.5-3.3) |
| B's pane script time | 0 ms (0-1.1) | 0 ms |
| B's deserialization stand-in (panel plus pane) | 6.2 ms (5.8-7.8) | 7.8 ms (7.6-8.6) |
| Service worker, all busy samples (re-run, see below) | 45.5 ms (44.1-46.6) | 52.5 ms (36.7-53.0) |
| A's own panel, for scale | 7 041 ms | 7 247 ms |

Correction after review: the first run counted only the worker's script samples, so its 1.9 / 1.6 ms left out the worker's native time ((program) and GC, where message deserialization runs). The spec now sums script and native samples. Re-run 2026-12-12 on `dddd676a`, same method, 3 runs per fixture, service worker row above from it; the other rows of that re-run agree with the first (B's deliveries 932 per minute; B's panel 1.6 / 1.6 ms, pane 0.6 / 0 ms, stand-in 6.4 / 8.2 ms).

Decision (D2): **below the bar, not built.** B's panel and pane cost under 10 ms per minute with the stand-in added (bar 50 ms); the service worker about 45-55 ms per minute with all its busy time, about half its bar (100 ms). Every batch does reach every window (B gets two deliveries per batch, as the audit said), but each one is dropped in microseconds. Tasks 3.x are not done; `skip_specs` stays; no product code, guide or architecture text changes. The backlog #151 row carries the numbers; closing it waits on the user.
