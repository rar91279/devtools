## ADDED Requirements

### Requirement: Caused by in Event detail
When the selected Timeline row has a cause, the Event section SHALL show one line "Caused by <label>" (with " ← <parent label>" when it has a parent). While the causing row is in the panel's buffer the label SHALL be a link that selects that row; when it is not, the line SHALL read "Caused by <label> (no longer in the Timeline)" without a link. The cause SHALL NOT appear as a key in the Event property list or in Copy. Aurelia 1 and Aurelia 2.

#### Scenario: Link selects the causing row [unit]
- **WHEN** the selected publish row's cause is the click row `tl-4`, which is in the buffer, and the user activates "Caused by click button.save"
- **THEN** row `tl-4` becomes the selected row

#### Scenario: Dropped cause [unit]
- **WHEN** the selected row's cause row is no longer in the buffer
- **THEN** the line reads "Caused by click button.save (no longer in the Timeline)" and is not a link

#### Scenario: No raw key [unit]
- **WHEN** a row with a cause is selected and the user copies it
- **THEN** neither the property list nor the copied text holds a `cause` or `causedBy` key

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the user records, clicks a publishing button and selects the publish row, on both fixtures
- **THEN** "Caused by click …" shows and activating it selects the click row
