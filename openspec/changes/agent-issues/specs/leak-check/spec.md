## ADDED Requirements

### Requirement: Last leak result kept for agents
The hook SHALL keep the leaked rows of the last finished Check for leaks as plain data (name, count, first reason), with no reference to a view-model, and SHALL clear them when a new check starts or the page navigates.

#### Scenario: Kept and cleared [unit]
- **WHEN** a check finishes with `user-card` leaked twice, and later a new check starts
- **THEN** the kept rows list `user-card` with count 2 after the first check and are empty after the start
