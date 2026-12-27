## MODIFIED Requirements

### Requirement: Links from the overview
The name of an app SHALL be the button that selects its root component in Components; the tiles SHALL open Components, Router, Store and Problems; a plugin name SHALL link to the Plugins tab, titled with it, while that tab is shown, and be plain text otherwise. The buttons other than the tiles SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses the name of the `second-app` section
- **THEN** the Components tab is shown with the `second-app` row selected

#### Scenario: Errors filter [unit]
- **WHEN** the user presses the Problems tile of an app
- **THEN** the Problems tab is shown

#### Scenario: Plugin links to their tabs [unit]
- **WHEN** the app's plugins are i18n, Validation and Cart, which has a panel
- **THEN** only "Cart" is listed, and it shows the Plugins tab

#### Scenario: No Plugins tab to open [unit]
- **WHEN** the app's plugins hold Cart and the Plugins tab is left out
- **THEN** "Cart" is plain text without a button

### Requirement: Facts per app
The tiles SHALL hold Components (counted as the Components status bar does), Routes (the route count and current path, for the app whose router the panel reads), Store (the count, and the names from two stores on) and Problems (as many as the Problems tab lists). A single app SHALL own every problem of the page; with several, an app owns those of its components. Plugins without a tab of their own SHALL be listed below, and the line SHALL be left out when there are none.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Store or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store tile reads 2 with "default, cart", and with only `default` 1 without a detail

#### Scenario: Only plugins with a tab [unit]
- **WHEN** the app's plugins are i18n and Validation
- **THEN** its section has no Plugins line
