## ADDED Requirements

### Requirement: Child aggregator found after a late container
When a publish comes from an event aggregator that the cached child aggregator list does not know, the hook SHALL read the list fresh once before it counts the aggregator as unknown. Aurelia 2.

#### Scenario: Container created after the first lookup [unit]
- **GIVEN** a child aggregator's container is created after the list was cached
- **WHEN** that aggregator publishes
- **THEN** the publish counts under the child container, and its Subscribers row shows "1 published"
