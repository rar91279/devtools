## ADDED Requirements

### Requirement: Used by components that cannot be read
When the consumers of a service cannot be read, the section "Used by components" SHALL say "Could not read the components that use it." with the reason and Retry.

#### Scenario: Read fails [unit]
- **WHEN** the page answers the read with an error
- **THEN** the notice title is "Could not read the components that use it."
