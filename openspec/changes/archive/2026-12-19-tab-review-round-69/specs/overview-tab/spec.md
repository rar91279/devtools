## MODIFIED Requirements

### Requirement: Links from the overview
The Components counts text SHALL be the button that selects the app's root component in Components (no separate "Show root"); the route count and the store names SHALL link to the Router and Store tabs; the plugin names "i18n" and "Validation" SHALL link to their own tabs when shown and every other plugin name to the Plugins tab, each titled with its target tab; the error count SHALL open Components with the search `has:errors`. The buttons SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses the counts text in the `second-app` section
- **THEN** the Components tab is shown with the `second-app` row selected

#### Scenario: Errors filter [unit]
- **WHEN** the user presses "2 errors" in an app section
- **THEN** the Components tab is shown with the search text `has:errors`

#### Scenario: Plugin links to their tabs [unit]
- **WHEN** the app's plugins are i18n, Validation and Cart, and the i18n and Validation tabs are shown
- **THEN** "i18n" shows the i18n tab, "Validation" the Validation tab and "Cart" the Plugins tab

## ADDED Requirements

### Requirement: Page status errors link
The "This page" lifecycle error item SHALL open Components with the search set to `has:errors`, as the per-app error count does.

#### Scenario: Page status errors link [unit]
- **WHEN** the user presses the Components link of the "2 lifecycle errors" item under "This page"
- **THEN** the Components tab is shown with the search text `has:errors`
