## ADDED Requirements

### Requirement: Search runs once typing pauses
The Elements pane search SHALL search the page once, 150 ms after the last keystroke, and SHALL search Aurelia 1 pages from the same component tree read as Aurelia 2 pages.

#### Scenario: Quick typing [unit]
- **WHEN** the user types `user` with less than 150 ms between keys
- **THEN** exactly one search eval runs, 150 ms after the last key

#### Scenario: Aurelia 1 search [unit]
- **WHEN** the user searches `user` on an Aurelia 1 page
- **THEN** `user-card` is found from the component tree read, without a full extraction
