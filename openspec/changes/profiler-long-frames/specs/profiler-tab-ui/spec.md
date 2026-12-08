## ADDED Requirements

### Requirement: Long frames in the activity detail
An activity with long frames SHALL show a "Long frames" group in its detail, one line per frame with its duration, blocking time and longest script, with Open in Sources and Open in editor at the right end, or "no script attribution" when Chrome names no script.

#### Scenario: No script attribution [unit]
- **WHEN** an activity has a frame without a script
- **THEN** its line reads "no script attribution" and has no open actions

#### Scenario: Slow script in real DevTools [e2e]
- **WHEN** the user records a click on Slow script click (`?slowscript`) on either fixture
- **THEN** the activity's Long frames line names the click listener's function, and Open in Sources opens the fixture file
