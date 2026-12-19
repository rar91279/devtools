## MODIFIED Requirements

### Requirement: Facts per app
Each app section SHALL list Route (the current path and the route count, for the app whose router the panel reads), Store (the store count and names, "1 store · default"), Components (components and attributes counted as the Components toolbar counts them, plus the app's lifecycle error count when above zero) and Plugins (only when some are detected). An app with neither router nor store SHALL show the single line "No router, no store".

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows Components and "No router, no store" and no Route, Store or Plugins row

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store fact reads "2 stores · default, cart", and with only `default` it reads "1 store · default"

## ADDED Requirements

### Requirement: Overview facts inset
The Overview facts SHALL start at the same left inset as the section header and the "No router, no store" and "This page" lines.

#### Scenario: One inset [e2e]
- **WHEN** the Overview shows the v2 fixture app
- **THEN** the left edge of the first fact label equals the left edge of the section title text
