## Why
The page hook computes template fields that no panel reads any more. Feature: ruling 17, second half, round 95 item 9. Depends on: `inspector-quieter`, which drops the last readers.

## What Changes
- `getTemplateSnapshot` no longer answers `componentKey`, `componentName`, `instructions`, `hasSlots`, `shadowMode` and `isContainerless`, and repeat items no `isFirst`, `isLast`, `isEven` and `isOdd`.

Aurelia 1 and 2 alike.

## Capabilities
### Modified Capabilities
- `component-inspector`.

## Impact
`src/hook/template-snapshot.ts`, `src/shared/types.ts`, tests. About -439 hook bytes (sketch: 253,148).
