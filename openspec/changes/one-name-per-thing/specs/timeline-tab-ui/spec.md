## ADDED Requirements

### Requirement: Show subscribers from a message row
The detail of a selected Message row SHALL show a "Show subscribers" link next to the subscriber count, which switches to the Messaging tab, sets its filter to the exact channel (or the message class label), selects that name and focuses the names tree. A channel missing from the snapshot SHALL leave the filter set and show the no-match line. Other rows SHALL not show the link.

#### Scenario: Link opens Messaging [e2e]
- **WHEN** the user selects the `counter:changed` Message row and activates "Show subscribers"
- **THEN** the Messaging tab is selected, its filter reads `counter:changed`, and that row is selected and focused

## REMOVED Requirements

### Requirement: Show listeners from a BUS row
**Reason**: Renamed: "subscribers" everywhere and the Messages layer (H4).
**Migration**: None.
