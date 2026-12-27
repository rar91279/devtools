## ADDED Requirements

### Requirement: Template controllers are quiet
In the Components tree the names of template controllers (`if`, `repeat`, `promise`, `au-slot` and the like) SHALL have the grey of their condition; components and attributes keep their colour. No row SHALL be hidden or marked by this.

#### Scenario: Colours [unit]
- **WHEN** the tree shows `counter` below `if`
- **THEN** the row of `if` has the class of the quiet name and `counter` has not

### Requirement: The only match is selected
When Find component has exactly one match and no component is selected, the match SHALL be selected and the focus SHALL stay in the field. An existing selection SHALL never be replaced by typing.

#### Scenario: Nothing selected [unit]
- **WHEN** the user types a text with one match
- **THEN** its row is selected and the field has the focus

#### Scenario: Something selected [unit]
- **WHEN** `app` is selected and the user types a text with one match
- **THEN** `app` stays selected
