## ADDED Requirements

### Requirement: Old rows fetch their state
The Store tab SHALL keep the state of the newest 50 actions (and row 0). An older row SHALL drop its state and, when selected, SHALL read it from the page once and show its state and Changes.

#### Scenario: 500 actions [unit]
- **WHEN** 500 actions are pushed
- **THEN** at most 51 records hold a state

#### Scenario: Selecting an old row [unit]
- **WHEN** the user selects the 400th newest action
- **THEN** its state and the previous row's state are each read from the page once, and its state and Changes are shown
