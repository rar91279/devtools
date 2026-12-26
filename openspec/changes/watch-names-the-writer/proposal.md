## Why
"Log changes" says `counter.value: 0 → 1` and links to our own script; the app's line is the fourth frame. Feature: round 97 item 10, point 7 of the review; first in line for hook bytes. Depends on: `hook-headroom-round-97`.

## What Changes
- The Console line and the Change row in the Timeline name the line of app code that wrote the value.

## Capabilities
### Modified Capabilities
- `property-watch-and-break`, `timeline-tab-ui`.

## Impact
`src/hook/install.ts`, `property-watch.ts`, `timeline.ts`; `timeline-tab.ts`. Measured in a scratch build: +154 bytes in hook.js.

Aurelia 1 and getters: as today, because the change is reported later and the writer is gone.
