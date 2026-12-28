## MODIFIED Requirements

### Requirement: Still activating toggle
The Components toolbar SHALL show a toggle "Still activating (<n>)" (`aria-label` "Still activating (<n>): show only these components", `aria-pressed`) only while at least one row is activating; on, the tree SHALL show those rows and their ancestors. When the last one settles the toggle SHALL turn off and go. On Aurelia 1 it SHALL never render.

#### Scenario: Nothing activating [unit]
- **WHEN** no row is activating
- **THEN** there is no "Still activating" toggle

#### Scenario: Filter keeps ancestors [unit]
- **WHEN** the toggle is on and only `slow-panel` is activating
- **THEN** the tree shows `slow-panel` and its ancestors only

### Requirement: Show a hidden selection
The note "The selected component is hidden by a tree setting." SHALL have a button "Show it" (aria-label "Show it: the selected component in the tree"). Pressing it SHALL turn off only the Hide settings that hide the selected row (a kind setting and the name rule when both match) and focus that row.

#### Scenario: Hidden repeat [unit]
- **GIVEN** `repeat` is selected and template controllers, custom attributes and framework elements are hidden
- **WHEN** the user presses "Show it"
- **THEN** `templateControllers` is false, the two other flags are still true and row `repeat` is focused
