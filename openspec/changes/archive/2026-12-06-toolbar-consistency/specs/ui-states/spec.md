## ADDED Requirements

### Requirement: One toolbar order
Every panel tab toolbar SHALL order its controls as: scope selector, primary actions, Clear, filter field with regex toggle (or tree search with its count and match buttons), category chips and view options, spacer, count, Refresh, leaving out what a tab does not have.

#### Scenario: Timeline order [unit]
- **WHEN** the Timeline toolbar renders
- **THEN** its controls in DOM order are Record, Reload and record, Clear, "Filter events", "Use regular expression", the layer chips

#### Scenario: Store order [unit]
- **WHEN** the Store toolbar renders with two stores
- **THEN** its controls in DOM order are the store picker, Dispatch…, Reset, Clear, "Filter actions", "Use regular expression", Hide matching, Refresh

#### Scenario: Messages order [unit]
- **WHEN** the Messaging Messages toolbar renders
- **THEN** its controls in DOM order are Pause, Clear, "Filter messages", "Use regular expression", Framework

### Requirement: One Refresh button
Tabs that reload data from the page SHALL use the shared `<refresh-button>`: an icon button with the same icon, `aria-label` "Refresh <things>" and title "Reload <things> from the page", where <things> is "components" (Components), "services" (Services), "channels and signals" (Messaging), "routes" (Router), "store state" (Store) and "plugin data" (Plugins). It SHALL be the last control of its toolbar.

#### Scenario: Labels [unit]
- **WHEN** `<refresh-button things="routes">` renders
- **THEN** the button has `aria-label` "Refresh routes" and title "Reload routes from the page" and calls `refresh` once on click

#### Scenario: Every reloading tab [e2e]
- **WHEN** the user opens Components, Services, Messaging Channels, Router, Store and Plugins in turn
- **THEN** each toolbar's last button has a title starting with "Reload " and ending with " from the page"

### Requirement: Toolbars wrap instead of stacking
The Services and Store toolbars SHALL be one row that wraps; when the tab is narrower than 480px the filter group SHALL take its own line. No toolbar SHALL scroll horizontally.

#### Scenario: Narrow Store [e2e]
- **WHEN** the panel is 360px wide and the Store tab is shown
- **THEN** the toolbar has no horizontal overflow and Refresh is visible
