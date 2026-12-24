## MODIFIED Requirements
### Requirement: Toolbar order and words
Every panel tab toolbar SHALL order its controls as: scope selector, primary actions, Clear, category chips and view options. A search SHALL NOT be in a toolbar but in the search row, whose end holds the view options of a pane without other controls. Refresh SHALL be in the status bar only. Clear in a toolbar SHALL show the word "Clear" and SHALL be disabled, not hidden, while there is nothing to clear. Chip labels SHALL be whole words at every width.

#### Scenario: Store order [unit]
- **WHEN** the Store toolbar renders with two stores
- **THEN** its controls in DOM order are the store select, Dispatch…, Pause, Clear, Preserve log, and the search row under it holds "Filter actions", "Use regular expression"

#### Scenario: Messages order [unit]
- **WHEN** the Messaging Messages toolbar renders
- **THEN** its controls in DOM order are Pause, Clear, Preserve log, and the search row above the list holds "Filter messages", "Use regular expression"

#### Scenario: Timeline order [unit]
- **WHEN** the Timeline toolbar renders
- **THEN** its controls in DOM order are Record, Reload and record, Clear, Load, then the layer chips, then the search row with "Filter events", "Use regular expression"

### Requirement: Toolbars wrap instead of stacking
A toolbar SHALL be one row that wraps; a search row SHALL be one row of full width that never wraps. No toolbar SHALL scroll horizontally.

#### Scenario: Narrow Store [e2e]
- **WHEN** the panel is 360px wide and the Store tab is shown
- **THEN** the toolbar has no horizontal overflow and the status bar's "Refresh store state" is visible
