## MODIFIED Requirements

### Requirement: One section per app
The Overview tab SHALL show one section per Aurelia app on the inspected page (or the selected frame), in start order, headed by the root component's name (with its host tag when it differs, or the host tag and "Not started" before the root exists) and "Aurelia N" only when the page's apps differ in version or the app is in an iframe, followed by only the facts that exist. The tab SHALL NOT show "App N" titles, a Version row or "None" rows. Aurelia 1 and Aurelia 2.

#### Scenario: Two apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture with `?twoApps`
- **THEN** the first section is headed `app` without a version, a Route with the current path and the fixture's route count and the store `default`; the second is headed `second-app` and says "No router, no store"; no text "App 1" or "None" is shown

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview tab is shown on the v1 fixture
- **THEN** the first section is headed by the root name without a version, a Route and the store `default`

#### Scenario: Counts [unit]
- **WHEN** an app's tree has 3 custom elements, 1 custom attribute and 1 template controller
- **THEN** its section says "3 components · 2 attributes", as the Components toolbar would

#### Scenario: Errors [unit]
- **WHEN** `getErrorCounts()` reports 2 errors for a component of the first app
- **THEN** the first section shows "2 errors" with a link to Components and the second shows no error text

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** both headers show their version

### Requirement: Links from the overview
The Components counts text SHALL be the button that selects the app's root component in Components (no separate "Show root"); the route count and the store names SHALL link to the Router and Store tabs, each plugin name to the Plugins tab, and the error count SHALL open Components with the search set to `has:errors`. The buttons SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses the counts text in the `second-app` section
- **THEN** the Components tab is shown with the `second-app` row selected

#### Scenario: Errors filter [unit]
- **WHEN** the user presses "2 errors" in an app section
- **THEN** the Components tab is shown with the search text `has:errors`
