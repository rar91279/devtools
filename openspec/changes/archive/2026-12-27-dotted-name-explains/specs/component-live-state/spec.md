## MODIFIED Requirements

### Requirement: Name click toggles an expandable row
In every surface that shows the property list, a click on the name of an expandable row (object, array, Map, Set or group row) SHALL expand or collapse it like the arrow, unless the click ends a text selection or the name is dotted ("Dotted name opens its explanation"). A click on the name of any other row SHALL do nothing new. Value clicks and keyboard behaviour SHALL NOT change.

#### Scenario: Name of an object row expands [unit]
- **WHEN** the user clicks the name of an object row once, then again
- **THEN** its disclosure has `aria-expanded="true"`, then `"false"`, and no editor opens

#### Scenario: Name of a primitive row [unit]
- **WHEN** the user clicks the name of an editable string row
- **THEN** no editor opens and nothing expands

#### Scenario: Name of a group row [unit]
- **WHEN** the user clicks the name of a group row
- **THEN** the group toggles

#### Scenario: Selecting the name [unit]
- **WHEN** a click on the name of an object row ends a text selection inside the name
- **THEN** the row does not toggle

#### Scenario: Name click in the panel [e2e]
- **WHEN** the user clicks the name of an object property of a selected component in the panel's Components tab
- **THEN** the row expands and shows its children
