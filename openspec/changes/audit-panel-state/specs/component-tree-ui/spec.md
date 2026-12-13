## ADDED Requirements

### Requirement: Tree selection follows the inspected component
The Components tab's tree highlight, breadcrumb and Select parent SHALL name the component the inspector shows. A tree choice SHALL NOT outlive a later selection of another component (Elements pick, custom-attribute row) or a reload after which the earlier component was not restored.

#### Scenario: Elements pick after a tree choice [unit]
- **WHEN** `counter` is chosen in the tree and then `user-card` is selected through the shell
- **THEN** the selected tree row and the breadcrumb's last item are `user-card`

#### Scenario: Reload with nothing restored [unit]
- **WHEN** `aui-5` is chosen in the tree, the page reloads and the restore finds no matching component
- **THEN** no tree row is selected because of `aui-5`
