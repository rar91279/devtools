## ADDED Requirements

### Requirement: Leak line without removal time
Each leak line SHALL read "<component> ×<n>" followed by its reasons, without the time since removal.

#### Scenario: Leaky panel [unit]
- **WHEN** one `leaky-panel` leaked
- **THEN** its line starts with "leaky-panel ×1" and contains no "ago"
