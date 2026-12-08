## ADDED Requirements

### Requirement: No detached notice while a reload restore runs
While the Components tab is still looking for the selected component after a page reload, it SHALL NOT show "Component was detached" and SHALL show the inspector note "Finding <name> on the reloaded page…" with the selected component's name. When the restore ends without the component, the existing notices SHALL apply.

#### Scenario: Reload with a selection [unit]
- **WHEN** `user-card` is selected, the page reloads and the first snapshot does not contain it yet
- **THEN** the tab shows "Finding user-card on the reloaded page…" and no "Component was detached"

#### Scenario: Restore finds the component [unit]
- **WHEN** a later snapshot within the restore time contains `user-card`
- **THEN** `user-card` is selected and neither note is shown

#### Scenario: Restore gives up [unit]
- **WHEN** the restore time passes without `user-card` or an ancestor
- **THEN** the finding note is gone and today's notices apply
