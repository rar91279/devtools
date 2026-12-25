## ADDED Requirements

### Requirement: Measuring again
A measurement that was stopped or replaced SHALL NOT select a component any more, also when its last tree read answers after a new measurement has begun.

#### Scenario: Pressed again [unit]
- **WHEN** a measurement of `counter` is stopped while the tree is being read, another component is picked and measured, and then the first read answers
- **THEN** `counter` is not selected
