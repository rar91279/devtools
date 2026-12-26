## ADDED Requirements

### Requirement: Long frame in the profiler answer
`aurelia_profiler` `stop` SHALL add `longFrame` with `ms` and `script` to an activity with a long frame, for the longest one, in the words of the Profiler tab.

#### Scenario: Slow click [unit]
- **WHEN** an agent stops a recording in which `slowClick()` blocked the page for 301 ms
- **THEN** the activity has `longFrame` whose `script` names "click → slowClick()"
