## MODIFIED Requirements

### Requirement: Overview tiles
Each app SHALL show tiles for Components, Routes, Stores and Problems with a number and, where it says more, a short detail, each a button that opens its tab. A tile whose tab does not exist for the app, or that would show 0, SHALL NOT be drawn. The accessible name SHALL hold label, number and detail.

#### Scenario: Tiles [unit]
- **WHEN** an app has 20 components with 7 attributes, 5 routes at `/users`, one store and no problem
- **THEN** three tiles show: Components 20 without a detail, Routes 5 "at /users", Stores 1 without a detail and with "default" in its title

#### Scenario: Problems [e2e]
- **WHEN** `broken-widget` failed and the user presses the Problems tile
- **THEN** the Problems tab is shown

### Requirement: Tile details
The Components tile SHALL have no detail. The Routes tile SHALL read "at <route>", and nothing at "/"; its title SHALL hold the whole route. The Stores tile SHALL list the names from two stores on, and its title SHALL name a single one.

#### Scenario: Home route [unit]
- **WHEN** the current route is "/"
- **THEN** the Routes tile shows its number only

### Requirement: Facts per app
The tiles SHALL hold Components (the app's custom elements, whatever a tree setting hides), Routes (the route count and current path, for the app whose router the panel reads), Stores (the count, and the names from two stores on) and Problems (as many as the Problems tab lists). A single app SHALL own every problem of the page; with several, an app owns those of its components. Plugins without a tab of their own SHALL be listed below, and the line SHALL be left out when there are none.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Stores or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Stores tile reads 2 with "default, cart", and with only `default` 1 without a detail

#### Scenario: Only plugins with a tab [unit]
- **WHEN** the app's plugins are i18n and Validation
- **THEN** its section has no Plugins line

### Requirement: Overview status bar
The Overview tab SHALL have no toolbar row. Its status bar SHALL count only apps in other frames, "1 app in iframes" ("3 apps in other frames" while an iframe is selected), and SHALL NOT count the apps in view. It SHALL hold the Overview's Refresh button (the shared `refresh-button`, "Refresh apps").

#### Scenario: Refresh in the bar [unit]
- **WHEN** the Overview tab is active on a page with 2 top-frame apps
- **THEN** the status bar has no text, holds a "Refresh apps" button, and the tab has no `.pane-toolbar`

#### Scenario: Iframe selected [unit]
- **WHEN** an iframe with 2 apps is selected and the top frame holds 3
- **THEN** the status bar reads "3 apps in other frames"

### Requirement: One section per app
The Overview tab SHALL show one section per Aurelia app on the inspected page (or the selected frame), in start order, headed by the root component's name (with its host tag when it differs, or the host tag and "Not started" before the root exists), followed by only the facts that exist. The tab SHALL NOT show "App N" titles, a Version row or "None" rows. Aurelia 1 and Aurelia 2.

#### Scenario: Two apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture with `?twoApps`
- **THEN** the first section is headed `app` with tiles for Components, Routes and Stores; the second is headed `second-app` with its Components tile and no "No router" text; no text "App 1" or "None" is shown

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview tab is shown on the v1 fixture
- **THEN** the first section is headed by the root name with tiles for Components, Routes and Stores

#### Scenario: Counts [unit]
- **WHEN** an app's tree has 3 custom elements, 1 custom attribute and 1 template controller
- **THEN** its Components tile reads 3 and says nothing about attributes

#### Scenario: Errors [unit]
- **WHEN** the Problems list has 2 errors of components of the first app
- **THEN** the first section has a Problems tile with 2 and the second has none

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** the page header reads "Aurelia" and each app section shows its version
