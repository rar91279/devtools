## Why
The same place, the head of the detail pane, has about seven forms. Feature: round 98 item 14, audit group 3. Depends on: `dead-style-rules`, `row-and-detail-actions`.

## What Changes
- One shared element for the head: a grey bar of 26 px, the name in bold at 8 px, the buttons at the right end.
- Timeline and Problems keep their second text line, on the same edge.
- "Caused by" moves into the section it belongs to.

## Capabilities
### Modified Capabilities
- `devtools-panel`, `messaging-tab`, `store-tab`, `timeline-tab-ui`.

## Impact
New `src/panel/detail-head.*` (only the panel uses it), all tabs with a detail pane, `inspector-view.html`, `styles/*`; pictures by QA.
