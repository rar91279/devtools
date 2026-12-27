## Why
A click that froze the page for 301 ms opens on an empty chart with a selected 0.3 ms row. The answer is the last line of the details of `app`, which reads as if `app` were slow. Feature: round 97 item 2, point 6 of the review. Depends on: `profiler-right-handler`, or the wrong name only gets bigger.

## What Changes
- The long frame is the first row of the Waterfall and is selected after Stop.
- The "Long frames" block under every other row goes.

## Capabilities
### Modified Capabilities
- `profiler-tab-ui`.

## Impact
`profiler-tab.ts` and `.html`, `profiler-waterfall.ts`, `src/shared/profile.ts`. 0 hook bytes. The same on Aurelia 1 and 2.
