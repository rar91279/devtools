## Why

The content script forwards every hook batch with `chrome.runtime.sendMessage`, which reaches every extension context: the service worker and the devtools page, panel and Elements pane of every open DevTools window, each of which drops other tabs' batches (#151, audit F16). Nine QA rounds measured no stream cost with one DevTools window; nobody measured two.

Roadmap feature id: `stream-port-measure` (roadmap "Next: round 34", item 6). Dependencies: last; a build changes the transport every streaming e2e depends on.

## What Changes

- Measure first, on the starting commit, both fixtures: two tabs, each with DevTools and the Aurelia panel open; tab A on `?soak` with Track updates on and the Timeline recording; tab B idle. Over 60 s count tab B's `chrome.runtime.onMessage` deliveries and CPU time in its panel and Elements pane, and the service worker's CPU time. Median of 3 runs.
- Bar (recorded default, user 2026-12-11): build only if tab B's panel plus pane spend more than 50 ms of CPU per minute on A's batches, or the service worker more than 100 ms per minute. Below it, #151 closes with the numbers once the user agrees; no code changes.
- Build (only past the bar): batches travel on the content script's existing `content-connection` port; the service worker forwards each to that tab's devtools page port only, with `{ frameId, url }`; the devtools page delivers it to its panel and pane windows; `chrome.runtime.sendMessage` for batches goes away.

Aurelia 1: the transport is version-neutral; if built, every streaming e2e runs on the v1 fixture three times.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None while measuring; `.openspec.yaml` sets `skip_specs: true`. If built, task 3.1 removes `skip_specs` and adds `hook-event-stream` deltas: MODIFIED "Content script forwards batches unchanged" (port instead of `sendMessage`) and "UI accepts batches only from the inspected tab's top frame" (frame from the message).

## Impact

Measuring: an opt-in e2e (`STREAM_MEASURE=1`) only. If built: `src/contentscript/contentscript.ts`, `src/background/background.ts`, `src/devtools/devtools.ts`, `src/sidebar/sidebar-debug-host.ts` (`onHookBatch`, `fromSelectedFrame`), `src/shared/types.ts`, their unit tests, every streaming e2e. No permission, dependency, page-side change or pre-hook byte.
