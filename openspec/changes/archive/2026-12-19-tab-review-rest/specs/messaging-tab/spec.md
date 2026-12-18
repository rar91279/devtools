## ADDED Requirements

### Requirement: Subscribers view defaults
The Subscribers view SHALL hide the Kind column when no row has a kind or is bound, select the first subscriber when a name's subscribers load and none is selected, and label the channel groups "Channels in Root container" (title "Root container only") and "Channels in <owner>" for a child event aggregator. Message class rows SHALL show the bare class name (no "(class)"); the "Message types" group SHALL carry the title "Messages published and subscribed by class".

#### Scenario: First show [unit]
- **WHEN** a channel with two subscribers and no kinds is selected
- **THEN** the first row is selected and the Kind column is hidden

#### Scenario: Group labels [unit]
- **WHEN** the Subscribers tree renders an app with a `service-scope` event aggregator
- **THEN** the groups read "Channels in Root container", "Message types", "Channels in service-scope" and "Signals"

## MODIFIED Requirements

### Requirement: Message log
The Messages view SHALL list the messages published on the event aggregator, newest on top, one row per publish with the time, the channel or the class name, a one-line payload preview without the class name, and the number of subscribers under "Received by". A publish with no subscribers SHALL show `0` in the warning colour with the title "Published with no subscribers". A message class name of 2 characters or fewer SHALL have the title "Class names are minified in production builds".

#### Scenario: Newest first (unit)
- **GIVEN** the hook logged `user:saved` (2 subscribers) and then `counter:changed` (0 subscribers)
- **WHEN** Messages renders
- **THEN** `counter:changed` is first with `0` in the warning colour, `user:saved` second with `2`, and the count is "2 messages"
