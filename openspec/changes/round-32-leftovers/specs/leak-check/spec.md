## ADDED Requirements

### Requirement: Values of removed components stay dropped during the check
During the second trip of Check for leaks, a read or an expansion of a stored inspector value whose root belongs to a component the check counts as removed SHALL answer that the value is gone and SHALL NOT store a new entry for it, so values the panel read or expanded before the removal do not keep the component alive and are not reported as a leak.

#### Scenario: Expansion after the drop [unit]
- **WHEN** during the second trip the panel expands a value of a removed component after its stored values were dropped
- **THEN** the hook answers that the value is gone and holds no entry for that component

#### Scenario: Inspected and expanded route component [e2e]
- **WHEN** on either fixture the user inspects a route component, expands one of its values, navigates away and back, and runs the check with the page's CPU throttled 4x, twenty times
- **THEN** no run reports that component as still in memory
