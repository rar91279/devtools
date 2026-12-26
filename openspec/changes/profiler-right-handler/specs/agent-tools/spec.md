## ADDED Requirements

### Requirement: Profiler triggers in the panel's words
The trigger text of an activity in `aurelia_profiler` `stop` SHALL be the one the Profiler's Activities list shows, " and more" included.

#### Scenario: Later slow click [unit]
- **WHEN** an agent stops a recording in which a second click caused the long frame
- **THEN** the activity's trigger reads "click → increment() and more"
