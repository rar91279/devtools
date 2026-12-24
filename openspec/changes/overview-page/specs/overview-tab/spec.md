## ADDED Requirements

### Requirement: Overview header
The Overview SHALL start with the Aurelia logo, a heading with the Aurelia major, one sentence about Aurelia, and links to the home page, the docs, the GitHub repository and the community, each opening in a new browser tab. Docs and repository SHALL be those of the major; with apps of both majors the heading SHALL read "Aurelia" and both docs links SHALL show. Nothing SHALL be loaded from the network.

#### Scenario: Aurelia 2 [e2e]
- **WHEN** the Overview is shown on the Aurelia 2 fixture
- **THEN** the heading reads "Aurelia 2" and the links go to https://aurelia.io, https://docs.aurelia.io, https://github.com/aurelia/aurelia and https://discourse.aurelia.io

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview is shown on the Aurelia 1 fixture
- **THEN** the docs link goes to https://aurelia.io/docs and the repository link to https://github.com/aurelia/framework

### Requirement: Overview tiles
Each app SHALL show tiles for Components, Routes, Store and Problems with a number and a short detail, each a button that opens its tab. A tile whose tab does not exist for the app, or that would show 0, SHALL NOT be drawn. The accessible name SHALL hold label, number and detail.

#### Scenario: Tiles [unit]
- **WHEN** an app has 20 components with 7 attributes, 5 routes at `/users`, one store and no problem
- **THEN** three tiles show: Components 20 "7 attributes", Routes 5 "/users", Store 1 "default"

#### Scenario: Problems [e2e]
- **WHEN** `broken-widget` failed and the user presses the Problems tile
- **THEN** the Problems tab is shown

### Requirement: Overview draws before the versions
The Overview SHALL draw as soon as the apps and the tree are read. Installed versions SHALL be filled in when they arrive, without moving the tiles.

#### Scenario: Stalled dev server [unit]
- **WHEN** the versions take 2 seconds
- **THEN** the tiles are shown before that and the header changes from "Aurelia 2" to the exact version

### Requirement: More facts about the app
Below its tiles an app SHALL show, only when known: the page address, "Vite dev server", the most frequent component with its number when it is there more than once, components that are still activating with the longest time, plugins and libraries. The panel SHALL NOT claim a production build. Each fact SHALL come from a read the tab makes anyway or from one small read when it opens.

#### Scenario: Still activating [unit]
- **WHEN** two components activate, the longer one for 2.3 seconds
- **THEN** the facts read "2 still activating, longest 2.3 s"

#### Scenario: Nothing special [unit]
- **WHEN** no component repeats, none is activating and no dev server is known
- **THEN** none of these facts is drawn

## MODIFIED Requirements

### Requirement: Links from the overview
The name of an app SHALL be the button that selects its root component in Components; the tiles SHALL open Components, Router, Store and Problems; the plugin names "i18n" and "Validation" SHALL link to their own tabs when shown and every other plugin name to the Plugins tab, each titled with its target tab. The buttons SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses the name of the `second-app` section
- **THEN** the Components tab is shown with the `second-app` row selected

#### Scenario: Errors filter [unit]
- **WHEN** the user presses the Problems tile of an app
- **THEN** the Problems tab is shown

#### Scenario: Plugin links to their tabs [unit]
- **WHEN** the app's plugins are i18n, Validation and Cart, and the i18n and Validation tabs are shown
- **THEN** "i18n" shows the i18n tab, "Validation" the Validation tab and "Cart" the Plugins tab

### Requirement: Facts per app
The tiles SHALL hold Routes (the route count and the current path, for the app whose router the panel reads), Store (the store count and names), Components (components and attributes counted as the Components status bar counts them) and Problems. Plugins SHALL be listed below only when some are detected. An app with neither router nor store SHALL show only its Components tile, with no line saying so.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Store or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store tile reads 2 with "default, cart", and with only `default` 1 with "default"

### Requirement: One section per app
The Overview tab SHALL show one section per Aurelia app on the inspected page (or the selected frame), in start order, headed by the root component's name (with its host tag when it differs, or the host tag and "Not started" before the root exists) , followed by only the facts that exist. The tab SHALL NOT show "App N" titles, a Version row or "None" rows. Aurelia 1 and Aurelia 2.

#### Scenario: Two apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture with `?twoApps`
- **THEN** the first section is headed `app` with tiles for Components, Routes and Store; the second is headed `second-app` with its Components tile and no "No router" text; no text "App 1" or "None" is shown

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview tab is shown on the v1 fixture
- **THEN** the first section is headed by the root name with tiles for Components, Routes and Store

#### Scenario: Counts [unit]
- **WHEN** an app's tree has 3 custom elements, 1 custom attribute and 1 template controller
- **THEN** its Components tile reads 3 with "1 attribute", as the Components status bar counts them

#### Scenario: Errors [unit]
- **WHEN** `getErrorCounts()` reports 2 errors for a component of the first app
- **THEN** the first section has a Problems tile with 2 and the second has none

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** the page header reads "Aurelia" and each app section shows its version

### Requirement: Page status in the overview
After the app sections the Overview tab SHALL show a "This page" list of only the states that are active: "Timeline is recording" (with a link to the Timeline), "Profiler is recording", and the apps in iframes (with the iframe labels). Problems SHALL be shown only on the app sections. When none is active the "This page" section SHALL NOT be rendered. Each item SHALL carry its meaning in text; a coloured dot SHALL be decoration only.

#### Scenario: Quiet page [unit]
- **WHEN** no component has errors, neither tab records and the only frame is the top frame with 2 apps
- **THEN** no "This page" section and no "nothing recording" text is rendered

#### Scenario: Errors only on the app [unit]
- **WHEN** 2 components of the app have lifecycle errors and neither tab records
- **THEN** the app section has a Problems tile and no "This page" section is rendered

#### Scenario: Recording [unit]
- **WHEN** the Timeline tab's recording flag turns on while the Overview is shown
- **THEN** a "This page" list appears saying "Timeline is recording" with a link that shows the Timeline tab

#### Scenario: Iframe apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture's `frames.html` (no top-frame app, one same-origin iframe app)
- **THEN** the list names the iframe's app count and label

## REMOVED Requirements

### Requirement: Aurelia links in the overview
**Reason**: the links stand in the header.
**Migration**: "Overview header".
