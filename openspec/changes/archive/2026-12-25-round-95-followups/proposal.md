## Why
Three small findings of the round 95 QA are open. Feature: round 96 item 0, carry-over. Depends on: nothing.

## What Changes
- An unknown cancel reason of the router reads "cancelled", no longer "redirected by a guard".
- Pressing Measure startup again while the tree is still being read cannot select the component of the first measurement.
- The Overview status bar no longer counts the apps in view.

## Capabilities
### Modified Capabilities
- `panel-router-tab`, `component-startup`, `overview-tab`.

## Impact
`src/shared/cancel-text.ts`, `src/panel/startup-measure.ts`, `components-tab.ts`, `overview-tab.ts`. 0 hook bytes. Aurelia 1 keeps "cancelled"; the other two points are the same on both versions.
