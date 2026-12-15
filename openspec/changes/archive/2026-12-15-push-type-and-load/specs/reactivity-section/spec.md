## ADDED Requirements

### Requirement: One Data flow load at a time
The section SHALL NOT start a Data flow load while one is running for the selected component; a request during a load SHALL run one more load after it ends, however many requests came in.

#### Scenario: Slow load [unit]
- **WHEN** `getDataFlow` takes 500 ms and three reload requests arrive during it
- **THEN** `getDataFlow` was called twice in total: the running load and one trailing load
