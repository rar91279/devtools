## ADDED Requirements

### Requirement: Profiler claim ends with any other run
The agent's claim on a Profiler recording SHALL end when a recording stops for any reason other than the agent's own `stop` (a panel stop, DevTools closing) and when a recording starts that the agent did not start, so `aurelia_profiler` `stop` never ends a recording the user started.

#### Scenario: DevTools closed and reopened [unit]
- **WHEN** an agent executes `aurelia_profiler` `start`, DevTools closes (the hook's devtools-closed steps run), the panel starts a Profiler recording and the agent executes `stop`
- **THEN** `stop` returns the not-own `error` and the panel's recording still runs
