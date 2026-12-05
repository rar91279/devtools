## MODIFIED Requirements

### Requirement: Message log
The Messages view SHALL list the messages published on the event aggregator, newest on top, one row per publish with the time, the channel or `Name (class)`, a one-line payload preview, and the number of subscribers it was delivered to. A publish with no subscribers SHALL show `0⚠` with the title "Published with no subscribers". A message class name of 2 characters or fewer SHALL have the title "Class names are minified in production builds". The toolbar SHALL show, in this order, Pause, Clear, a Filter field (matching channel and preview), the Framework chip (shared with Subscribers; hides `au:` and `i18n:` messages) and the count "N messages". With no messages it SHALL say "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."

#### Scenario: Newest first (unit)
- **GIVEN** the hook logged `user:saved` (2 subscribers) and then `counter:changed` (0 subscribers)
- **WHEN** Messages renders
- **THEN** `counter:changed` is first with `0⚠`, `user:saved` second with `2`, and the count is "2 messages"

#### Scenario: Counter publish (panel e2e and CDP e2e)
- **WHEN** the user clicks + on the fixture's About page
- **THEN** a `counter:changed` row appears with `value:` in its preview and 1 subscriber, and its detail names `onCounterChanged`, not "anonymous"
