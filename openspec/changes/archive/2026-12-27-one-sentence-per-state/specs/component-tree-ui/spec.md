## MODIFIED Requirements

### Requirement: Detached selection shows a stale header
When the selected component is listed in a `tree-changed` `removed` list or is absent from a new snapshot, the inspector SHALL keep its last values read-only, call `unwatchComponent`, show "This component is no longer on the page." with a "Select parent" button, and announce "This component is no longer on the page." If the same id reappears, the header SHALL clear and watching SHALL resume.

#### Scenario: Toggle off selected if child
- **WHEN** the `if`-guarded CE is selected and a snapshot without it is applied
- **THEN** the text "This component is no longer on the page." is visible and values are not editable

#### Scenario: Select parent
- **WHEN** the stale header is shown and the user activates "Select parent"
- **THEN** the nearest ancestor still present (the `if` row) becomes selected and focused

### Requirement: Tree pane states
The tree pane SHALL show "Looking for components…" when no tree arrived within 300 ms, "No components found in this app." with a Refresh button for an empty app, and on `{ error }` a `role=alert` notice "Could not read the component tree." with the error's first line and a Retry button, keeping the last good tree dimmed. During refresh it SHALL set `aria-busy="true"` on the tree without moving focus or selection.

#### Scenario: Error with retry
- **WHEN** the host returns `{ error: 'TypeError: x' }` for the tree and the user activates Retry
- **THEN** the alert shows "Could not read the component tree." and the tree is requested again

#### Scenario: Busy during refresh
- **WHEN** a refresh is in flight
- **THEN** the tree has `aria-busy="true"` and the focused row keeps focus

### Requirement: No detached notice while a reload restore runs
While the Components tab is still looking for the selected component after a page reload, it SHALL NOT show "This component is no longer on the page." and SHALL show the inspector note "Finding <name> on the reloaded page…" with the selected component's name. When the restore ends without the component or any ancestor, the tab SHALL drop the earlier tree choice and show the shell's selection, so no "This component is no longer on the page." notice names an id from the earlier page.

#### Scenario: Reload with a selection [unit]
- **WHEN** `user-card` is selected, the page reloads and the first snapshot does not contain it yet
- **THEN** the tab shows "Finding user-card on the reloaded page…" and no "This component is no longer on the page."

#### Scenario: Restore finds the component [unit]
- **WHEN** a later snapshot within the restore time contains `user-card`
- **THEN** `user-card` is selected and neither note is shown

#### Scenario: Restore gives up [unit]
- **WHEN** the restore time passes without `user-card` or an ancestor
- **THEN** the finding note is gone, the earlier tree choice is dropped and "This component is no longer on the page." is not announced

### Requirement: Known parents stay bounded
The Components tab SHALL remember parents only for the components of the current tree and for the ancestor chain of the selected component, and SHALL forget all of them when the page navigates. "This component is no longer on the page." and "Select parent" SHALL work as before.

#### Scenario: Old components are forgotten [unit]
- **WHEN** 50 trees each with 100 new component ids are applied and none of them is selected
- **THEN** the tab knows at most the parents of the last tree

#### Scenario: Detached selection keeps its chain [unit]
- **GIVEN** `user-detail` under `app` is selected
- **WHEN** a tree without `user-detail` is applied and the user activates "Select parent"
- **THEN** `app` is selected

#### Scenario: Navigation [unit]
- **WHEN** the page navigates
- **THEN** no parent of the old page is known and an `aui-3` of the new page is never reported as detached because of the old page
