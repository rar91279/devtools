## ADDED Requirements

### Requirement: Early events link to the Timeline
When the pane shows the early events note, it SHALL be followed by a link "Show in Timeline" that opens the Aurelia panel on the Timeline tab (`au-devtools:open-panel` with `tab: 'timeline'`). Aurelia 1 and 2.

#### Scenario: Opens the Timeline [unit]
- **WHEN** the user activates "Show in Timeline"
- **THEN** `openPanel` is called with `tab: 'timeline'` and the panel switches to the Timeline tab on that message
