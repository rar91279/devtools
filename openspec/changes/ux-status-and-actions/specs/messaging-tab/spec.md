## MODIFIED Requirements

### Requirement: Message log toolbar and empty state
The Messages view toolbar SHALL show, in this order, Pause, Clear and a Filter field (matching channel and preview); the "Aurelia's own" chip sits by the views (see "Aurelia's own messages checkbox"). The status bar SHALL show "N messages" (and in Subscribers one item per shown group, "N channels", "N message types" and "N signals", a group with none left out, "0 channels" when all are empty) and the match item while the filter has text. With no messages it SHALL say "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."

#### Scenario: Counter publish (panel e2e and CDP e2e)
- **WHEN** the user clicks + on the fixture's About page
- **THEN** a `counter:changed` row appears with `value:` in its preview and 1 subscriber, and its detail names `onCounterChanged`, not "anonymous"
