## Why

Round 85 QA did not pass:
- **D1**: on Aurelia 2, a value converter called from a component under `au-viewport` has no component. The Resources row has no link, and the Sources pane shows the last selection instead of "Called by". resources-devtools:163 and sources-pane-devtools:181 fail on every run, local and CI.
- **Detection time**: an Aurelia 2 app that starts late reaches the first Components row after 1,572 ms. The bar is 1,000 ms; Aurelia 1 takes 83 ms.
- **Ponytail 3**: while recording, the Aurelia 1 converter owner index is rebuilt for the whole app on every tree change.

## What Changes

- D1: the Timeline's `ownerOf` falls back, on an index miss, to the binding's own controller: the value whose constructor is the root controller's, as `binding-owners.ts` already does. From that controller it climbs to the custom element. No new tree walk.
- Detection: the panel and the panes re-read detection as soon as an `app-started` event arrives (and on the prehook's `detected` message, if it reaches the panel). The 2 s poll only covers what events miss.
- Aurelia 1 converter owners: the index is built on the first lookup miss after a tree change, not on every tree change.
- converter-callers is archived once QA passes D1.

## Capabilities

### Modified Capabilities
- `timeline-recording`: converter caller owners under a viewport; the Aurelia 1 index on demand.
- `aurelia-detection`: detection follows the app start event.

## Impact

Code:
- `src/hook/timeline.ts` (`ownerOf`)
- `src/hook/converter-calls.ts` (Aurelia 1 index)
- `src/sidebar/devtools-shell.ts` (event to `refreshDetectionState`)

Plus unit specs. Hook at most +150 bytes. No e2e change: resources-devtools:163 and sources-pane-devtools:181 already cover D1, and `RELIABILITY_MEASURE` covers detection.
