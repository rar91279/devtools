## ADDED Requirements

### Requirement: Soak heap baseline
The soak check SHALL read the page and panel heap after a full garbage collection and SHALL fail when either is more than twice the lowest reading taken so far in the run.

#### Scenario: Heap measured against the lowest reading [e2e]
- **WHEN** the soak run takes its minute readings
- **THEN** each heap reading is compared with the lowest earlier reading, not with the first
