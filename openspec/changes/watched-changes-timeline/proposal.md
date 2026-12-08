## Why

"Log changes" and "Break on change" on a property write the old and new value to the page console only. The Timeline, where the user sees the click, the message and the navigation around a change, does not show it.

Roadmap feature id: `watched-changes-timeline` (roadmap "Next: round 24", item 3; closes backlog #55). Dependencies: after `round-23-leftovers` (both touch the Timeline).

## What Changes

- While the Timeline records with the Events layer on, a change of a watched property (Log changes or Break on change) also adds a Timeline row: type word "Change", title `<component>.<property>`, detail with the old and new value previews, the bounded old and new values as payload, and the component link as on event rows.
- No new layer or chip (ASK USER default): the rows belong to the Events layer.
- The console output stays as it is.

## v1 behaviour

Property watch works on Aurelia 1 through the same `listen` helper; the rows appear on Aurelia 1 the same way.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Watched change rows".
- `timeline-tab-ui`: ADDED "Change row words".

## Impact

`src/hook/property-watch.ts` (`onChange` dependency), `src/hook/timeline.ts` (`recordChange`), `src/hook/install.ts` (wiring), `src/panel/tabs/timeline-tab.ts` (type word and detail); unit and e2e tests; user guide. No `types.ts` shape change (the row uses existing `TimelineRow` fields), no permission, dependency or pre-hook byte.
