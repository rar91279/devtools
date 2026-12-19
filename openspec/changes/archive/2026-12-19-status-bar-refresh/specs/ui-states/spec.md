## MODIFIED Requirements

### Requirement: Toolbar order and words
Every panel tab toolbar SHALL order its controls as: scope selector, primary actions, Clear, filter field with regex toggle (or tree search), category chips and view options, spacer, count. Refresh SHALL NOT be in a tab toolbar (it is in the status bar). Every Clear SHALL show the word "Clear", and Clear SHALL be disabled, not hidden, while there is nothing to clear. Chip labels SHALL be whole words at every width.

#### Scenario: Store order [unit]
- **WHEN** the Store toolbar renders with two stores
- **THEN** its controls in DOM order are the store select, Dispatch…, Clear, "Filter actions", "Use regular expression"

#### Scenario: Messages order [unit]
- **WHEN** the Messaging Messages toolbar renders
- **THEN** its controls in DOM order are Pause, Clear, "Filter messages", "Use regular expression", "Include Aurelia's own messages"

#### Scenario: Timeline order [unit]
- **WHEN** the Timeline toolbar renders
- **THEN** its controls in DOM order are Record, Reload and record, Clear, "Filter events", "Use regular expression", the layer chips

### Requirement: One Refresh button
Tabs that reload data from the page SHALL use the shared `<refresh-button>`: an icon button with the same icon, `aria-label` "Refresh <things>" and title "Read <things> again from the page", where <things> names what the tab reads ("apps", "components", "services", "routes", …). Each such tab SHALL have exactly one, at the right end of the panel status bar.

#### Scenario: Labels [unit]
- **WHEN** `<refresh-button things="routes">` renders
- **THEN** the button has `aria-label` "Refresh routes" and title "Read routes again from the page" and calls `refresh` once on click

#### Scenario: Every reloading tab [e2e]
- **WHEN** the user opens Overview, Components, Services, Resources, Messaging Subscribers, Router, Store, i18n, Validation and Plugins in turn
- **THEN** the status bar's last button has a title starting with "Read " and ending with " again from the page", and the tab panel holds no button named "Refresh …"

### Requirement: Toolbars wrap instead of stacking
The Services and Store toolbars SHALL be one row that wraps; when the tab is narrower than 480px the filter group SHALL take its own line. No toolbar SHALL scroll horizontally.

#### Scenario: Narrow Store [e2e]
- **WHEN** the panel is 360px wide and the Store tab is shown
- **THEN** the toolbar has no horizontal overflow and the status bar's "Refresh store state" is visible
