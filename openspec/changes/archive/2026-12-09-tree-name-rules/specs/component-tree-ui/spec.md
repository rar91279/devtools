## ADDED Requirements

### Requirement: Rows hidden by the name rule
While the name rule is on and valid, a row whose name or written tag matches SHALL be hidden like the other tree settings, its children moved up to the nearest shown row; the "hidden by a tree setting" note's Show it SHALL turn the rule off and keep its text.

#### Scenario: Rule hides and moves children up [unit]
- **WHEN** the rule `^ux-` is on and `ux-card` has a child `user-card`
- **THEN** `ux-card` is hidden and `user-card` shows under `ux-card`'s parent

#### Scenario: Written tag [unit]
- **WHEN** the rule `person` is on and a `user-card` row is written as `<ux-person>`
- **THEN** that row is hidden

#### Scenario: Components only keeps the rule [unit]
- **WHEN** the rule is on and the user ticks or clears Components only
- **THEN** the rule's text and its on/off state are unchanged

#### Scenario: Rule off or invalid [unit]
- **WHEN** the rule is off, or its text is not a valid expression
- **THEN** no row is hidden by it

#### Scenario: Show it [unit]
- **WHEN** the selected component is hidden by the rule and the user presses Show it
- **THEN** the rule is off, its text is kept and the row shows

#### Scenario: Aurelia 2 rule [e2e]
- **WHEN** the user sets the rule to a fixture element's name on the Aurelia 2 fixture
- **THEN** the row is gone, its children sit under its parent, and selecting it from the Elements pane then Show it brings it back

#### Scenario: Aurelia 1 rule [e2e]
- **WHEN** the user sets the rule to a fixture element's name on the Aurelia 1 fixture
- **THEN** the row is gone and its children sit under its parent
