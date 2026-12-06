## MODIFIED Requirements

### Requirement: Show subscribers from a message row
The detail of a selected Message row SHALL show "Show subscribers" as the first text button of the Event section's links line, which switches to the Messaging tab, sets its filter to the exact channel (or the message class label), selects that name and focuses the names tree. A channel missing from the snapshot SHALL leave the filter set and show the no-match line. Other rows SHALL not show the button.

#### Scenario: Link opens Messaging [e2e]
- **WHEN** the user selects the `counter:changed` Message row and activates "Show subscribers"
- **THEN** the Messaging tab is selected, its filter reads `counter:changed`, and that row is selected and focused

#### Scenario: Same style as the other links [unit]
- **WHEN** a Message row is selected
- **THEN** the first button of the first links line has the class `text-btn` and the text "Show subscribers", in the line that also holds "Show in Router" and "Show in Profiler" when they apply
