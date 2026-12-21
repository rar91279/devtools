## Why

Market research 2026-12-21, sections 2 and 5: across every competitor's store reviews the top complaints are "the app is not detected", memory and CPU overhead, and breakage after Chrome updates; ratings are poor everywhere (Vue 2.1, Angular 3.1, React 3.6), so reliability is the clearest way to stand out. Section 4 adds two pain points: module-load and router import errors arrive without component or route context (framework #926), and Chrome or DevTools bugs get blamed on the extension (Discourse 6542, Chrome 140-142).

At HEAD:
- Late starts are detected (`aurelia-detection` "Late-starting apps are detected without reload", "App that starts after the pre-hook stood down"), but no test measures how long detection takes, and nothing measures the panel's idle CPU and memory with DevTools open (the opt-in `stream-measure-devtools.spec.ts` measures streaming between two tabs, not an idle panel).
- Router errors are recorded with source `navigation` (`router.ts:393`, `router-v1.ts:209` call `errors.record(error, 'navigation')`) but without the path being navigated to; the Timeline detail says "Raised in navigation". A failed lazy route import ("Failed to fetch dynamically imported module …") reads like a network error with no route.
- The Troubleshooting section has no note about Chrome bugs that look like extension bugs.

## What Changes

- An opt-in measurement spec (`RELIABILITY_MEASURE=1`, Developers write it, QA runs it) records: time from the app's start to the panel's first tree on a `?delayStart=5000` page (both fixtures, Aurelia 1 with its own delay if the fixture supports one, else Aurelia 2 only); script time per minute and JS heap of the panel, the Elements pane and the page hook with DevTools open on an idle app for 5 minutes. Bars below; QA records the numbers and anything over a bar becomes round 86 item 0.
- A navigation error carries `route`, the path the router was navigating to, on Aurelia 1 and 2; the Timeline error detail reads "Raised in navigation to <route>" (a word change of the existing line); Overview's error rows put the route in their title. A module-load failure during a navigation gets the same route.
- Troubleshooting gains "It broke after a Chrome update" with the Chrome 140-142 example and what to check.

## Capabilities

### Modified Capabilities
- `aurelia-detection`: measured detection time and idle cost (opt-in, QA).
- `error-recording`: navigation errors carry the route.
- `user-docs`: Troubleshooting note on Chrome bugs.

## Impact

`src/hook/router.ts`, `src/hook/router-v1.ts`, `src/hook/errors.ts`, `src/shared/types.ts`, `src/panel/tabs/timeline-tab.ts` and the Overview error rows, a new opt-in e2e spec, docs (user guide Troubleshooting, Antora `troubleshooting.adoc`). Hook about +150 bytes. Aurelia 1 and 2.
