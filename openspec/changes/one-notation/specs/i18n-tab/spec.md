## MODIFIED Requirements

### Requirement: Missing view limits
The Missing view SHALL keep at most 200 rows, then show "and N more" up to 1,000 more keys, then "and at least 1,000 more". One recording SHALL run per page: starting it for another app stops the first and restores that app's `tr`.

#### Scenario: Overflow capped [unit]
- **WHEN** more than 200 missing keys are recorded
- **THEN** the view shows "and N more" below the table, and past 1,000 more "and at least 1,000 more"

#### Scenario: Recording moves to another app [unit]
- **WHEN** app A records and the user starts recording for app B
- **THEN** app A's `tr` is the original again and only app B is recorded

#### Scenario: Empty states [unit]
- **WHEN** the view is not recording and has no rows
- **THEN** it reads "Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys."
