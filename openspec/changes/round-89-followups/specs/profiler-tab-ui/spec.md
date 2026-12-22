## ADDED Requirements

### Requirement: One start at a time
While a Profiler start (Record, Ctrl+E or Reload and profile) waits for the page hook, another start SHALL do nothing: the hook gets one `startProfiling` call, the button keeps its label and one "Recording started" is announced. A start that fails SHALL end the wait, so Record works again.

#### Scenario: Double click before the hook answers [unit]
- **WHEN** Record is clicked twice before `startProfiling` resolves
- **THEN** `startProfiling` is called once and, after it resolves, the button reads "Stop"

#### Scenario: Failed start [unit]
- **WHEN** the first start answers with a hook error and Record is clicked again
- **THEN** `startProfiling` is called a second time
