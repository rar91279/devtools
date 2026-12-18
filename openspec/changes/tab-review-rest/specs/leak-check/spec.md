## ADDED Requirements

### Requirement: Leak line without removal time
After a full garbage collection each leak line SHALL read "<component> ×<n>", without the time since removal, followed by its reasons. Without a full garbage collection the line keeps "· still in memory <n> s after removal", the only evidence it has.

#### Scenario: Leaky panel [unit]
- **WHEN** one `leaky-panel` leaked
- **THEN** its line starts with "leaky-panel ×1" and contains no "ago"
