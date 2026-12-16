## ADDED Requirements

### Requirement: Navigation start times are released
The Router tab SHALL drop a navigation's start time when its end or error event arrives, so the start map holds only navigations still running.

#### Scenario: Many navigations [unit]
- **WHEN** 50 navigations start and end
- **THEN** no start time is kept and each end row shows its duration
