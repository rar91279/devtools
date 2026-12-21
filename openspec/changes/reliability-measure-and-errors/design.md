## Context

Read on HEAD `388bff47`. Bytes: `build/hook.js` 254,360 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD:
- `errors.ts` `record(error, source, component)`; `ErrorEntry` has no route. `install.ts:443` passes `(error) => errors.record(error, 'navigation')` to `installRouterTaps`. v2 `installRouterTap` (`router.ts:386`) subscribes to the router's channels and calls `onError(e?.error)`; the event `e` holds the instructions (`toEvent(channel, e)` turns them into `RouterNavigationEvent.instructions`). v1 `installV1RouterTap` calls `onError(args?.result?.output)`; `v1NavigationEvent` reads the instruction's fragment.
- `timeline-tab.ts:143` `RAISED_IN.navigation = 'navigation'`; `:158` writes "Raised in".
- `e2e/tests/stream-measure-devtools.spec.ts` shows how to read script time per page from a CPU profile of the shared extension renderer and the panel's view-model through CDP (`e2e/helpers/devtools-cdp.ts`). Fixture `?delayStart=<ms>` exists on Aurelia 2 (`main.ts:42`).

## Verify first

1. Does the v1 fixture support a delayed start? If not, add one in its `main.js` the same way (query parameter `delayStart`), since detection parity matters; the Aurelia 2 fixture's `package.json` is never touched.
2. v2: the router's error event: which field holds the attempted instructions (`e.instructions` or `e.navigation.instructions`)? `toEvent` already reads it; reuse its path text (`instructionsText` in `timeline.ts:125` or the router's own). v1: `args.instruction.fragment`.
3. Where do Overview error rows show detail today (title or a line)? Put the route where the source already shows; no new line.
4. Discourse 6542: read the thread (public page) to get the Chrome versions and the symptom right for the troubleshooting note. If it cannot be read, write the note without the thread number's details and say so in the commit body.

## Decisions

**D1** `ErrorEntry.route?: string`; `record(error, 'navigation', {}, route)` from both taps with the attempted path. The same error object seen again later keeps the first entry (existing `seen` rule), so the route is set on the first record.

**D2** Timeline detail: "Raised in navigation to /users/1" when `route` is set, "Raised in navigation" otherwise. Overview: nothing changes; it shows per-component error counts only, and a navigation error has no component (Verify first 3). Agents get `route` through `aurelia_read errors` unchanged code (it is a field of the entry).

**D3** Measurement spec `e2e/tests/reliability-measure-devtools.spec.ts`, skipped unless `RELIABILITY_MEASURE=1`, prints one line per measure and asserts nothing beyond the bars:
- Detection: `?delayStart=5000`, DevTools open on the Aurelia panel; time from the page's `au-started` (read on the page) to the first tree row in the panel. Bar: at most 1,000 ms.
- Idle: DevTools open, Aurelia panel shown, Elements pane shown once, page idle 5 minutes (`IDLE_MINUTES` to shorten). Script time per minute of the panel and of the Elements pane (CPU profile split by script as `stream-measure` does) and of the page hook (page CPU profile, frames from `hook.js`). Bars: panel at most 300 ms per minute, pane at most 100 ms per minute, page hook at most 50 ms per minute. JS heap of the panel page at 1 and 5 minutes; bar: growth at most 2 MB.
QA runs it once on both fixtures and records the numbers in the QA report and in this change's tasks.

**D4** Troubleshooting "It broke after a Chrome update.": what changed is often Chrome's DevTools, not the extension (Chrome 140-142 had such bugs, Discourse 6542); turn the extension off and check whether the problem stays; update Chrome; reload the extension in `chrome://extensions`; then report it with the Chrome version.

## Noise pass (UX expert)

Timeline and Overview error details: the route joins an existing line. No new text elsewhere in the UI.

## Not done

- Fixes for what the measurement shows: QA measures in this round; anything over a bar is round 86 item 0.
- Module-load errors outside a navigation (a lazy `au-compose`): no route or component is known from the error; left as today.
