## ADDED Requirements

### Requirement: Tree selection follows the inspected component
The Components tab's tree highlight, breadcrumb and Select parent SHALL name the component the inspector shows. A tree choice SHALL NOT outlive a later selection of another component (Elements pick, custom-attribute row) or a reload after which the earlier component was not restored.

#### Scenario: Elements pick after a tree choice [unit]
- **WHEN** `counter` is chosen in the tree and then `user-card` is selected through the shell
- **THEN** the selected tree row and the breadcrumb's last item are `user-card`

#### Scenario: Reload with nothing restored [unit]
- **WHEN** `aui-5` is chosen in the tree, the page reloads and the restore finds no matching component
- **THEN** no tree row is selected because of `aui-5`

#### Scenario: Shell selection after a tree choice [unit]
- **WHEN** `panel` is chosen in the tree and the shell then selects a custom attribute `tooltip` before or after it caught up with `panel`
- **THEN** the tab's selected key is `tooltip`

#### Scenario: Elements pick of the earlier element after a tree choice [unit, e2e]
- **WHEN** the first `user-card` is picked in Elements, the second is chosen in the tree and the first is then picked in Elements again
- **THEN** the selected tree row is the first `user-card`

#### Scenario: Reload forgets the panel's selection [unit]
- **WHEN** the inspected page navigates
- **THEN** the panel's shell selection is empty, so a restore that finds nothing shows no component from the earlier page

## MODIFIED Requirements

### Requirement: No detached notice while a reload restore runs
While the Components tab is still looking for the selected component after a page reload, it SHALL NOT show "Component was detached" and SHALL show the inspector note "Finding <name> on the reloaded page…" with the selected component's name. When the restore ends without the component or any ancestor, the tab SHALL drop the earlier tree choice and show the shell's selection, so no "Component was detached" notice names an id from the earlier page.

#### Scenario: Reload with a selection [unit]
- **WHEN** `user-card` is selected, the page reloads and the first snapshot does not contain it yet
- **THEN** the tab shows "Finding user-card on the reloaded page…" and no "Component was detached"

#### Scenario: Restore finds the component [unit]
- **WHEN** a later snapshot within the restore time contains `user-card`
- **THEN** `user-card` is selected and neither note is shown

#### Scenario: Restore gives up [unit]
- **WHEN** the restore time passes without `user-card` or an ancestor
- **THEN** the finding note is gone, the earlier tree choice is dropped and "Selected component was detached." is not announced
