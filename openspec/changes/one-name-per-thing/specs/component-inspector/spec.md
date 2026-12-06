## ADDED Requirements

### Requirement: Still activating line
For a selected component whose activation is still running the inspector SHALL show "Still activating (<s> s)." or "Still activating." when the start is unknown, and, when a descendant is activating too, "Waiting for <child>." with <child> as a link (`aria-label` "Select <child> in Components") to the deepest one. When the selected component settles it SHALL announce "<name> finished activating after <s> s".

#### Scenario: Waiting for a child [unit]
- **WHEN** the selected `app` and its descendant `slow-panel` are activating
- **THEN** the inspector says "Still activating" and "Waiting for slow-panel.", and the link selects `slow-panel`

## REMOVED Requirements

### Requirement: Activation pending line
**Reason**: "Activation pending" is framework jargon in the first word (H9); replaced by "Still activating line".
**Migration**: None.
