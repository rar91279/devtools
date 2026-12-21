## ADDED Requirements

### Requirement: One fact per status item
Each tab's status bar item SHALL hold one fact, and a secondary item that would read 0 SHALL be hidden. Components SHALL count custom attributes apart from components and without template controllers; Store SHALL count this page's actions apart from those kept from before a reload.

#### Scenario: Other tabs [unit]
- **WHEN** Messaging Subscribers lists channels and message types, Resources hides framework rows, and the Router shows History
- **THEN** Messaging has one item per group, Resources adds "N hidden", and the Router sub-tab reads "History" without a count

#### Scenario: Components counts [unit]
- **WHEN** the scope holds 20 custom elements, 2 custom attributes and 5 template controllers
- **THEN** the status items are "20 components" and "2 attributes"

#### Scenario: Store after a reload [unit]
- **WHEN** Preserve log keeps 4 actions from before a reload and 1 action follows it
- **THEN** the status items are "1 action" and "4 before reload"

### Requirement: Actions shown in pairs and on hover
Open actions on Inspector Internals rows and Timeline stack frames SHALL be visible only while the row is hovered or holds focus. Where a panel row or detail opens a class in Sources it SHALL also offer Editor; without a class both SHALL be disabled with the reason in their title. Jumps to a component SHALL read "Select in Components" with the name in the title. Save SHALL be hidden while there is nothing to save.

#### Scenario: Timeline without rows [unit]
- **WHEN** the Timeline has no rows and no file is loaded
- **THEN** no Save button is rendered and Load is

#### Scenario: Validation jump label [unit]
- **WHEN** a validation result owned by `counter` is selected
- **THEN** its button reads "Select in Components" and its title contains "counter"
