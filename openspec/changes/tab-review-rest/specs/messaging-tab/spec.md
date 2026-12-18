## ADDED Requirements

### Requirement: Received by names the owner
Each "Received by" row SHALL name its owner component as a link that selects it in Components when the owner can be selected (plain text otherwise), and SHALL offer Open in Sources for its subscribe site.

#### Scenario: Owner link [unit]
- **WHEN** a message received by `onCounterChanged` of `counter` is selected
- **THEN** its Received by row has a "Select counter in Components" link and a Sources button

### Requirement: Subscribers view defaults
The Subscribers view SHALL hide the Kind column when no row has a kind, select the first subscriber when it is first shown, and label the channel group "Channels in <container>".

#### Scenario: First show [unit]
- **WHEN** the Subscribers view is first shown with three subscribers and no kinds
- **THEN** the first row is selected and there is no Kind header

## MODIFIED Requirements

### Requirement: Message log
The Messages view SHALL list the messages published on the event aggregator, newest on top, one row per publish with the time, the channel or the class name, a one-line payload preview without the class name, and the number of subscribers under "Received by". A publish with no subscribers SHALL show `0` in the warning colour with the title "Published with no subscribers". A message class name of 2 characters or fewer SHALL have the title "Class names are minified in production builds".

#### Scenario: Newest first (unit)
- **GIVEN** the hook logged `user:saved` (2 subscribers) and then `counter:changed` (0 subscribers)
- **WHEN** Messages renders
- **THEN** `counter:changed` is first with `0` in the warning colour, `user:saved` second with `2`, and the count is "2 messages"
