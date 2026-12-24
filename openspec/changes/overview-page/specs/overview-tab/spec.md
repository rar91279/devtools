## ADDED Requirements

### Requirement: Overview header
The Overview SHALL start with the Aurelia logo, a heading with the Aurelia major, one sentence about Aurelia, and links to the home page, the docs, the GitHub repository and the community, each opening in a new browser tab. Docs and repository SHALL be those of the major; with apps of both majors the heading SHALL read "Aurelia" and both docs links SHALL show. Nothing SHALL be loaded from the network.

#### Scenario: Aurelia 2 [e2e]
- **WHEN** the Overview is shown on the Aurelia 2 fixture
- **THEN** the heading reads "Aurelia 2" and the links go to https://aurelia.io, https://docs.aurelia.io, https://github.com/aurelia/aurelia and https://discourse.aurelia.io

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview is shown on the Aurelia 1 fixture
- **THEN** the docs link goes to https://aurelia.io/docs and the repository link to https://github.com/aurelia/framework

#### Scenario: No app yet [unit]
- **WHEN** `getApps()` returns no app
- **THEN** the heading reads "Aurelia" and the links are those of Aurelia 2

### Requirement: What the header says about the page
A box in the header SHALL show, only when known: the Aurelia version (when all apps are of one major), "Vite dev server" and the page address. The address SHALL leave out the protocol and the query, because a query can hold a token; its title SHALL hold the whole address. The panel SHALL NOT claim a production build.

#### Scenario: Dev server [e2e]
- **WHEN** the Overview is shown on a page of a Vite dev server
- **THEN** the box holds "Vite dev server"

#### Scenario: Address [unit]
- **WHEN** the page is `http://localhost:4173/users?token=1`
- **THEN** the box holds "localhost:4173/users"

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
- **THEN** the tiles are shown before that and the version box changes from "Aurelia 2" to the exact version

#### Scenario: Another page [unit]
- **WHEN** the page reloads and its versions are not read yet
- **THEN** the version of the page before is not shown

### Requirement: More facts about the app
Below its tiles an app SHALL show, only when known: components that are still activating with the longest time, the most frequent component with its number when it is there more than once, plugins and libraries. The first two SHALL open Components with that search. The time SHALL count on in the panel, without a read of the page, until the end of an activation is pushed.

#### Scenario: Still activating [unit]
- **WHEN** two components activate, the longer one for 2.3 seconds
- **THEN** the facts read "2 still activating, longest 2.3 s"

#### Scenario: Nothing special [unit]
- **WHEN** no component repeats and none is activating
- **THEN** none of these facts is drawn

## MODIFIED Requirements

### Requirement: Links from the overview
The name of an app SHALL be the button that selects its root component in Components; the tiles SHALL open Components, Router, Store and Problems; the plugin names "i18n" and "Validation" SHALL link to their own tabs when shown and every other plugin name to the Plugins tab, each titled with its target tab. The buttons other than the tiles SHALL use the Components-header button style.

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
The tiles SHALL hold Components (components and attributes, counted as the Components status bar does), Routes (the route count and current path, for the app whose router the panel reads), Store (the count and names) and Problems (as many as the Problems tab lists). A single app SHALL own every problem of the page; with several, an app owns those of its components. Plugins SHALL be listed below only when some are detected.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Store or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store tile reads 2 with "default, cart", and with only `default` 1 with "default"

### Requirement: One section per app
The Overview tab SHALL show one section per Aurelia app on the inspected page (or the selected frame), in start order, headed by the root component's name (with its host tag when it differs, or the host tag and "Not started" before the root exists), followed by only the facts that exist. The tab SHALL NOT show "App N" titles, a Version row or "None" rows. Aurelia 1 and Aurelia 2.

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
- **WHEN** the Problems list has 2 errors of components of the first app
- **THEN** the first section has a Problems tile with 2 and the second has none

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** the page header reads "Aurelia" and each app section shows its version

### Requirement: Page status in the overview
After the app sections the Overview tab SHALL show a "This page" list of only the states that are active: "Timeline is recording" (with a link to the Timeline), "Profiler is recording", the apps in iframes (with the iframe labels), and "N problems not tied to an app" (with a link to Problems) when several apps or none are listed. When none is active the "This page" section SHALL NOT be rendered. Each item SHALL carry its meaning in text; a coloured dot SHALL be decoration only.

#### Scenario: Quiet page [unit]
- **WHEN** no component has errors, neither tab records and the only frame is the top frame with 2 apps
- **THEN** no "This page" section and no "nothing recording" text is rendered

#### Scenario: Errors only on the app [unit]
- **WHEN** 2 components of the app have lifecycle errors and neither tab records
- **THEN** the app section has a Problems tile and no "This page" section is rendered

#### Scenario: Problem of no app [unit]
- **WHEN** no app has started and the page has one uncaught error
- **THEN** the "This page" list says "1 problem not tied to an app" with a link that shows the Problems tab

#### Scenario: Recording [unit]
- **WHEN** the Timeline tab's recording flag turns on while the Overview is shown
- **THEN** a "This page" list appears saying "Timeline is recording" with a link that shows the Timeline tab

#### Scenario: Iframe apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture's `frames.html` (no top-frame app, one same-origin iframe app)
- **THEN** the list names the iframe's app count and label

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree, the route and route count from `getRouterSnapshot`, and the page address with one small read; problems, recording states and frames SHALL come from the panel shell. Package versions SHALL come from devtools-settings "Exact Aurelia version when proven".

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`

### Requirement: Overview facts inset
The Overview header, app names, tiles, facts and "This page" list SHALL start at the same left inset, with the content at most 960 px wide.

#### Scenario: One inset [e2e]
- **WHEN** the Overview shows the v2 fixture app, wide and at 320 px
- **THEN** the left edges of the logo, the section title, the first tile and the first fact label are equal, and nothing overflows

### Requirement: Exact version in the app header
When the exact Aurelia version is proven (devtools-settings "Exact Aurelia version when proven" and "Version proof belongs to the app"), the version box of the page header SHALL show "Aurelia <version>" with the same title. Without proof it SHALL show "Aurelia N" with a title that says why in one sentence. With apps of both majors each app's own header SHALL show it instead, muted.

#### Scenario: Proven version [e2e]
- **WHEN** the v2 fixture's entry script is served at a path naming `aurelia@<the fixture's aurelia version>` and the Overview is shown
- **THEN** the version box shows "Aurelia <that version>"

#### Scenario: Bundled fixture [e2e]
- **WHEN** the Overview is shown on the v1 or the v2 fixture as built
- **THEN** the version box shows "Aurelia 1" or "Aurelia 2", titled "No loaded file path or Vite dev server names one exact version."

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the Overview lists a bundled Aurelia 2 app of the top frame and DevTools also lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs` loaded by an iframe
- **THEN** the version box shows "Aurelia 2" and no exact version

#### Scenario: Two apps, one version [unit]
- **WHEN** the page holds two Aurelia 2 apps
- **THEN** the version box shows "Aurelia 2", titled "This page has more than one Aurelia 2 app, so the exact version of each is not certain."

## REMOVED Requirements

### Requirement: Aurelia links in the overview
**Reason**: the links stand in the header.
**Migration**: "Overview header".
