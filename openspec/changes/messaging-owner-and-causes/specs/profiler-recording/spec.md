## ADDED Requirements

### Requirement: Activity cause
An activity that opens while the Timeline holds a cause SHALL keep that cause (`rowId`, `label`, `parent`, strings only) as `cause`; with no cause held it SHALL have none. Aurelia 1 and Aurelia 2.

#### Scenario: Click starts an activity [unit]
- **WHEN** the Timeline and the Profiler record and a recorded click handler writes a binding that opens an activity
- **THEN** the activity's `cause.label` is the click row's label

#### Scenario: Timeline off [unit]
- **WHEN** only the Profiler records
- **THEN** no activity has a `cause`
