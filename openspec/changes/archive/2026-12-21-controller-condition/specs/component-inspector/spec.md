## ADDED Requirements

### Requirement: Condition expression on template controller rows
On Aurelia 2, the Template controllers rows of `if`, `switch` and `case` SHALL show the expression of their `value` binding before the active state, read when the Template section is read. An `else` row SHALL show the expression of its `if` and be active when that `if` is not. The Components tree SHALL NOT show it.

#### Scenario: if row [unit]
- **WHEN** the template has `<div if.bind="isEditing">` and `isEditing` is true
- **THEN** the controller row reads "if", "isEditing", "active"

#### Scenario: else row [unit]
- **WHEN** an `else` follows `<div if.bind="isEditing">` and `isEditing` is false
- **THEN** the else row reads "else", "isEditing", "active"
