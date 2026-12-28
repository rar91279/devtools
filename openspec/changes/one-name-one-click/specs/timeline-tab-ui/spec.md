## MODIFIED Requirements

### Requirement: Caused by in Event detail
When the selected Timeline row has a cause, Details SHALL show one line "Caused by <cause>" (with " ← <parent>" if any). While the causing row is in the buffer, the cause SHALL have the words of Messaging ("click → counter.increment()"), the element in its title, and link to that row; else the line SHALL read "Caused by <label> (no longer in the Timeline)" without a link. No cause key in the property list or Copy. Aurelia 1 and Aurelia 2.

#### Scenario: Link selects the causing row [unit]
- **WHEN** the selected publish row's cause is the click row `tl-4`, which is in the buffer, and the user activates "Caused by click → counter.save()"
- **THEN** row `tl-4` becomes the selected row

#### Scenario: Without a handler [unit]
- **WHEN** the causing row is a publish, a navigation or an event without a readable handler
- **THEN** the line has its label, "Caused by publish a", as a link

#### Scenario: Dropped cause [unit]
- **WHEN** the selected row's cause row is no longer in the buffer
- **THEN** the line reads "Caused by click button.save (no longer in the Timeline)" and is not a link

#### Scenario: No raw key [unit]
- **WHEN** a row with a cause is selected and the user copies it
- **THEN** neither the property list nor the copied text holds a `cause` or `causedBy` key

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the user records, clicks a publishing button and selects the publish row, on both fixtures
- **THEN** "Caused by click → counter.increment()" shows and activating it selects the click row
