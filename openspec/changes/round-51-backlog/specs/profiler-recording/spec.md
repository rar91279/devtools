## ADDED Requirements

### Requirement: Settled requests are not kept without a timing entry
A request that settled without a Resource Timing entry SHALL leave the pending join list 5 s after it settled, at the next request settle or entry batch, without a timer; its span SHALL keep the headers end.

#### Scenario: No entry comes [unit]
- **WHEN** 100 fetches settle without Resource Timing entries during a recording and 6 s later one more fetch settles
- **THEN** the pending list holds at most that last fetch and the 100 spans keep `endsAt: 'headers'`

#### Scenario: Late entry within the wait [unit]
- **WHEN** a fetch settles and its entry arrives 1 s later
- **THEN** the span ends at the entry's `responseEnd`
