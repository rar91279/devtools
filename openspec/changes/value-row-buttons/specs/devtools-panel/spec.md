## ADDED Requirements

### Requirement: Same buttons on every value row
Every row that shows a value in the shared property list or in a plugin section SHALL offer Copy, and the payload rows of Messaging, Timeline and Store SHALL also offer "More actions" with "Log to console" where the value can be logged. Controller and Scope rows SHALL have no buttons.

#### Scenario: Plugin row [unit]
- **WHEN** a plugin section has a row with a value
- **THEN** the row has Copy on hover and focus

#### Scenario: Payload row [unit]
- **WHEN** the payload of a message is an object with `id`
- **THEN** the row `id` has Copy and "More actions" with "Log to console"
