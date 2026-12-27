## Why
The same action has a visible button in one tab, a menu entry in the next and other words in a third. Feature: round 98 item 8, review point 10 (messages, Timeline) with audit group 4. Depends on: `value-row-buttons`.

## What Changes
- Messages: `Log to console` (title `Log the payload to the console`); `Copy as JSON` and `Exclude this message` move into `…`.
- Timeline: Save and Load move into `…`, as in the Profiler. The Store keeps `Export` and `Import…`.
- Sources, Editor and Elements on rows show on hover or focus at the right end, in every list.
- Validation says `Elements`, the Timeline `Show in Messaging`; Select in Components stands first in every tab with the title `Select X in Components (key)`.

## Capabilities
### Modified Capabilities
- `messaging-tab`, `timeline-tab-ui`, `devtools-panel`, `ui-states`, `validation-tab`, `reactivity-graph`.

## Impact
`messaging-tab.*`, `timeline-tab.*`, `validation-tab.*`, `i18n-tab.html`, `services-tab.*`, `resources-tab.*`, `problems-tab.*`, `leak-check.html`, `inspector-view.html`, `styles/*`; messaging.adoc, timeline.adoc, validation.adoc, i18n.adoc, memory.adoc.
