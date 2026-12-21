## MODIFIED Requirements

### Requirement: One section per app
The Overview tab SHALL show one section per Aurelia app on the inspected page (or the selected frame), in start order, headed by the root component's name (with its host tag when it differs, or the host tag and "Not started" before the root exists) and "Aurelia N" only when the page's apps differ in version or the app is in an iframe, followed by only the facts that exist. The tab SHALL NOT show "App N" titles, a Version row or "None" rows. Aurelia 1 and Aurelia 2.

#### Scenario: Two apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture with `?twoApps`
- **THEN** the first section is headed `app` without a version, a Route with the current path and the fixture's route count and the store `default`; the second is headed `second-app` and shows its Components row and no "No router" text; no text "App 1" or "None" is shown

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

### Requirement: Facts per app
Each app section SHALL list Route (the current path and the route count, for the app whose router the panel reads), Store (the store count and names, "1 store · default"), Components (components and attributes counted as the Components toolbar counts them, plus the app's lifecycle error count when above zero) and Plugins (only when some are detected). An app with neither router nor store SHALL show only its Components row, with no line saying so.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows Components, no Route, Store or Plugins row, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store fact reads "2 stores · default, cart", and with only `default` it reads "1 store · default"

### Requirement: Page status in the overview
After the app sections the Overview tab SHALL show a "This page" list of only the states that are active: the lifecycle error total when above zero, "Timeline is recording" (with a link to the Timeline), "Profiler is recording", and the apps in iframes (with the iframe labels). When none is active the "This page" section SHALL NOT be rendered. Each item SHALL carry its meaning in text; a coloured dot SHALL be decoration only.

#### Scenario: Quiet page [unit]
- **WHEN** no component has errors, neither tab records and the only frame is the top frame with 2 apps
- **THEN** no "This page" section and no "nothing recording" text is rendered

#### Scenario: Recording [unit]
- **WHEN** the Timeline tab's recording flag turns on while the Overview is shown
- **THEN** a "This page" list appears saying "Timeline is recording" with a link that shows the Timeline tab

#### Scenario: Iframe apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture's `frames.html` (no top-frame app, one same-origin iframe app)
- **THEN** the list names the iframe's app count and label

### Requirement: Overview facts inset
The Overview facts SHALL start at the same left inset as the section header and the "This page" list.

#### Scenario: One inset [e2e]
- **WHEN** the Overview shows the v2 fixture app
- **THEN** the left edge of the first fact label equals the left edge of the section title text
