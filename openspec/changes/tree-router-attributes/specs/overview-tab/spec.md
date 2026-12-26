## MODIFIED Requirements

### Requirement: Facts per app
The tiles SHALL hold Components (the app's custom elements, whatever a tree setting hides), Routes (the route count and current path, for the app whose router the panel reads), Store (the count, and the names from two stores on) and Problems (as many as the Problems tab lists). A single app SHALL own every problem of the page; with several, an app owns those of its components. Plugins without a tab of their own SHALL be listed below, and the line SHALL be left out when there are none.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Store or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store tile reads 2 with "default, cart", and with only `default` 1 without a detail

#### Scenario: Only plugins with a tab [unit]
- **WHEN** the app's plugins are i18n and Validation
- **THEN** its section has no Plugins line
