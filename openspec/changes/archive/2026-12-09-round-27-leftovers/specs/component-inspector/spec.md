## ADDED Requirements

### Requirement: Object-valued setter rows indent their children
A Computed setter row whose value is an object SHALL expand like a property row, with its children one 12px indent step right of the row's name, and SHALL have no edit control.

#### Scenario: Children one step in [e2e]
- **WHEN** the user expands the Computed setter row `contact` of `user-card` on either fixture
- **THEN** the first child's name starts 12px (within 1px) right of `contact`'s name

#### Scenario: Disclosure and no editor [unit]
- **WHEN** the inspector renders a Computed setter row whose value is an object
- **THEN** the row has a disclosure control and no edit control
