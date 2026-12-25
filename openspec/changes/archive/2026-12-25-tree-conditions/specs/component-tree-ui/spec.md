## ADDED Requirements

### Requirement: Condition behind if and switch
On Aurelia 2 an `if` or `switch` row SHALL show its condition muted behind the name, cut to the row with the whole text of the snapshot in the title and the accessible name. Badges SHALL keep their room. The component search SHALL NOT match it. Aurelia 1 rows SHALL stay as they are.

#### Scenario: Fixture [e2e]
- **WHEN** the Components tree shows the `if` around `toggled-panel`
- **THEN** its row reads "if" and "showPanel", with the title and accessible name "if, showPanel"; on Aurelia 1 it reads "if" alone

#### Scenario: Narrow [unit]
- **WHEN** the condition is longer than the row
- **THEN** it is cut and the title holds all of it
