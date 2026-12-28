## Why

Feature R99/12 (group 5, audit 9, first point, and round 98 QA, M). Depends on no other change of this round.

Small words such as `twoWay`, `toView` and `event` float 1.0 to 1.4 px above their line in the inspector. In trees and lists they stand on the line.

## What Changes

- Small words share the baseline of their row in every section of the inspector.
- A binding row is 20 px high, also with an event.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-inspector`: Small words stand on the line

## Impact

- `src/sidebar/styles/*.css` (rows of the inspector), at most the templates of these rows
- Bytes: 0 in the hook files.
