## MODIFIED Requirements

### Requirement: No-match line on every filtered list
When a non-empty text filter hides every row, the Store action log, Resources, Messaging messages and Services SHALL show `No <things> match "<query>".` with a "Clear filter" button that empties the filter and moves focus to it. Aurelia 1 and Aurelia 2.

#### Scenario: Resources [unit]
- **WHEN** the Resources filter is `zzz` and no resource matches
- **THEN** the list shows `No resources match "zzz".` and "Clear filter"

#### Scenario: Store actions [unit]
- **WHEN** the Store action filter matches no action
- **THEN** `No actions match "<query>".` is shown and "Clear filter"

#### Scenario: Clear filter [e2e]
- **WHEN** the user presses Clear filter in Services on the v1 fixture
- **THEN** the filter is empty, has focus, and the services are listed again
