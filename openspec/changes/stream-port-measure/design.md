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
