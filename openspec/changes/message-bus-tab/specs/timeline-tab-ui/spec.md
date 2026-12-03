# Spec Delta

## ADDED Requirements

### Requirement: Show listeners from a BUS row
The Event section of a selected Event bus row SHALL show a "Show listeners" link next to the subscriber count. Activating it SHALL switch to the Messaging tab, set its filter to the exact channel (or the message class label), select that name and focus the names tree. A channel missing from the snapshot SHALL leave the filter set and show the no-match line.

#### Scenario: Link opens Messaging (real DevTools over CDP)
- **GIVEN** DevTools is open on the fixture, recording, and the counter's `+` published `counter:changed`
- **WHEN** the user selects that BUS row and activates "Show listeners"
- **THEN** the Messaging tab is selected, its filter reads `counter:changed`, and the `counter:changed` row is selected and focused

#### Scenario: Link on a non-bus row (unit)
- **WHEN** a click row (layer Events) is selected
- **THEN** no "Show listeners" link is shown

#### Scenario: Channel not in the snapshot (unit)
- **WHEN** "Show listeners" is activated for a channel that the Messaging snapshot does not contain
- **THEN** the Messaging filter is set to that channel and the no-match line is shown
