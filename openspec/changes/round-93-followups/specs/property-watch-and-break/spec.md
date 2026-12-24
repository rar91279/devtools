## ADDED Requirements

### Requirement: Longer waits for a missing watch target
While a watched component is missing after a reload, the time between two reads of the component tree SHALL double from 100 ms to at most 1 second, within the 5 second limit.

#### Scenario: Missing component [unit]
- **WHEN** the component does not come back
- **THEN** the tree is read at most 9 times in 5 seconds
