## MODIFIED Requirements

### Requirement: Console line
In the Elements and Sources panes the inspector header SHALL show the component's slot as a muted "== $auN" behind its name, with the title "Type $auN in the Console to use this component". In the panel tree, the selected row and a hovered or focused row SHALL show that row's own slot as "$auN", and the panel inspector header SHALL show none. Rows without a slot and slots the page owns SHALL show nothing.

#### Scenario: Selected row and header [unit]
- **WHEN** the user selects `counter` in the panel tree
- **THEN** its row shows "$au0" and the panel inspector header has no "== $au0"

#### Scenario: Elements pane [unit]
- **WHEN** `counter` is inspected in the Elements pane with slot 0
- **THEN** its title line ends with "== $au0", read out as "In the Console: $au0", and there is no separate line
