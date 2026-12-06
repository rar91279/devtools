## ADDED Requirements

### Requirement: Toolbar order and words
Every panel tab toolbar SHALL order its controls as: scope selector, primary actions, Clear, filter field with regex toggle (or tree search), category chips and view options, spacer, count, Refresh. Every Clear SHALL show the word "Clear", and Clear SHALL be disabled, not hidden, while there is nothing to clear. Chip labels SHALL be whole words at every width.

#### Scenario: Store order [unit]
- **WHEN** the Store toolbar renders with two stores
- **THEN** its controls in DOM order are the store select, Dispatch…, Clear, "Filter actions", "Use regular expression", Refresh

#### Scenario: Messages order [unit]
- **WHEN** the Messaging Messages toolbar renders
- **THEN** its controls in DOM order are Pause, Clear, "Filter messages", "Use regular expression", "Include Aurelia's own messages"

#### Scenario: Timeline order [unit]
- **WHEN** the Timeline toolbar renders
- **THEN** its controls in DOM order are Record, Reload and record, Clear, "Filter events", "Use regular expression", the layer chips

## REMOVED Requirements

### Requirement: One toolbar order
**Reason**: Replaced by "Toolbar order and words" (Reset, Hide matching and the Framework chip are gone).
**Migration**: None.
