## Why
Seven of eight DOM event rows read "click", and the filter does not search handlers. Feature: round 97 item 3, point 5 of the review. Depends on: nothing.

## What Changes
- A DOM event row is named after its handler, else after its element.
- The filter finds handlers. The Handler line in the details goes, because the name says it.

## Capabilities
### Modified Capabilities
- `timeline-tab-ui`.

## Impact
`timeline-tab.ts`. 0 hook bytes. The same on Aurelia 1 and 2. `timeline.adoc` may be edited in this round.
