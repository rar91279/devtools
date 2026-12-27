## MODIFIED Requirements

### Requirement: Event detail
Selecting a row SHALL show the detail region "Details" with one action row (Select in Components, the docs link, Show in Messaging, Show in Router, Show in Profiler, Elements, Sources, Editor, each when it applies, then "More actions" with the Exclude actions), an Event facts list (see "Event facts without repeats") and a Payload section only when there is a payload. There SHALL be no Component section. The selection SHALL be kept by row id across new rows and filter changes.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event facts show "Target" `button.increment` without quotes and no Type, name or time row, the Payload section lists payload fields, and the action row has "Select in Components"

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** "Select in Components" is disabled with the title "This component is no longer on the page."
