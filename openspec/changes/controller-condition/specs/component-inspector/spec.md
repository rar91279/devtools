## ADDED Requirements

### Requirement: Condition expression on template controller rows
On Aurelia 2, the Template controllers rows of `if`, `switch` and `case` SHALL show the expression of their `value` binding before the active state, read when the Template section is read. The Components tree SHALL NOT show it.

#### Scenario: if row [unit]
- **WHEN** the template has `<div if.bind="isEditing">` and `isEditing` is true
- **THEN** the controller row reads "if", "isEditing", "active"
