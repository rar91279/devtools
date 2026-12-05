## ADDED Requirements

### Requirement: Activation pending line
For a selected component with a pending activation the inspector SHALL show "Activation pending for <s> s." and, when a descendant is pending too, "Waiting for <child>." with <child> as a link (`aria-label` "Select <child> in Components") to the deepest pending descendant. When the selected component settles it SHALL announce "<name> finished activating after <s> s".

#### Scenario: Waiting for a child [unit]
- **WHEN** the selected `app` is pending and its descendant `slow-panel` is pending
- **THEN** the inspector says "Waiting for slow-panel." and the link selects `slow-panel` in Components

#### Scenario: Settled announcement [unit]
- **WHEN** an `activation-settled` event for the selected `slow-panel` arrives with `after` 2300
- **THEN** "slow-panel finished activating after 2.3 s" is announced
