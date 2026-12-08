## ADDED Requirements

### Requirement: Soak heap baseline
The soak check SHALL fail when the page or panel heap is more than twice the lowest reading taken so far in the run.

#### Scenario: Heap measured against the lowest reading [e2e]
- **WHEN** the soak run takes its minute readings
- **THEN** each heap reading is compared with the lowest earlier reading, not with the first
