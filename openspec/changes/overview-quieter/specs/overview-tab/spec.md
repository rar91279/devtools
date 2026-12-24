## ADDED Requirements

### Requirement: Tile details
The Components tile SHALL have no detail. The Routes tile SHALL read "at <route>", and nothing at "/"; its title SHALL hold the whole route. The Store tile SHALL list the names from two stores on, and its title SHALL name a single one.

#### Scenario: Home route [unit]
- **WHEN** the current route is "/"
- **THEN** the Routes tile shows its number only

### Requirement: Which libraries are listed
Aurelia 2 packages that every app or the router brings along (kernel, metadata, platform, platform-browser, runtime, runtime-html, template-compiler, expression-parser, route-recognizer, aurelia) SHALL be left out unless their version differs. For Aurelia 1 only router, store, i18n, validation and dialog SHALL be listed, always with their version and none marked.

#### Scenario: Internal package differs [unit]
- **WHEN** Aurelia is 2.0.0 and kernel 2.0.0-rc.2
- **THEN** kernel is listed with its version, marked

### Requirement: Libraries without a proven Aurelia version
Without a proven Aurelia version, equal versions SHALL read "all <version>" and unequal ones SHALL stand beside every name.

#### Scenario: Only plugins proven [unit]
- **WHEN** state 2.0.0 and i18n 2.0.0-rc.2 are proven and Aurelia is not
- **THEN** both names have their version and none is marked

## MODIFIED Requirements

### Requirement: Overview header
The Overview SHALL start with the Aurelia logo, a heading with the exact Aurelia version when it is proven and else the major, the headline of aurelia.io ("Simple. Powerful. Unobtrusive."), and links to the home page, the docs, the GitHub repository and the community, each opening in a new browser tab. Docs and repository SHALL be those of the major; with apps of both majors the heading SHALL read "Aurelia" and both docs links SHALL show. Nothing SHALL be loaded from the network.

#### Scenario: Aurelia 2 [e2e]
- **WHEN** the Overview is shown on the Aurelia 2 fixture
- **THEN** the heading starts with "Aurelia 2" and the links go to https://aurelia.io, https://docs.aurelia.io, https://github.com/aurelia/aurelia and https://discourse.aurelia.io

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview is shown on the Aurelia 1 fixture
- **THEN** the docs link goes to https://aurelia.io/docs and the repository link to https://github.com/aurelia/framework

#### Scenario: No app yet [unit]
- **WHEN** `getApps()` returns no app
- **THEN** the heading reads "Aurelia" and the links are those of Aurelia 2

### Requirement: Overview tiles
Each app SHALL show tiles for Components, Routes, Store and Problems with a number and, where it says more, a short detail, each a button that opens its tab. A tile whose tab does not exist for the app, or that would show 0, SHALL NOT be drawn. The accessible name SHALL hold label, number and detail.

#### Scenario: Tiles [unit]
- **WHEN** an app has 20 components with 7 attributes, 5 routes at `/users`, one store and no problem
- **THEN** three tiles show: Components 20 without a detail, Routes 5 "at /users", Store 1 without a detail and with "default" in its title

#### Scenario: Problems [e2e]
- **WHEN** `broken-widget` failed and the user presses the Problems tile
- **THEN** the Problems tab is shown

### Requirement: Overview draws before the versions
The Overview SHALL draw as soon as the apps and the tree are read. Installed versions SHALL be filled in when they arrive, without moving the tiles.

#### Scenario: Stalled dev server [unit]
- **WHEN** the versions take 2 seconds
- **THEN** the tiles are shown before that and the heading changes from "Aurelia 2" to the exact version, and no tile moves, also when the library list brings a scrollbar

#### Scenario: Another page [unit]
- **WHEN** the page reloads and its versions are not read yet
- **THEN** the version of the page before is not shown

### Requirement: More facts about the app
Below its tiles an app SHALL show, only when known: components that are still activating with the longest time, and plugins. The first SHALL open Components with that search. The time SHALL count on in the panel, without a read of the page, until the end of an activation is pushed.

#### Scenario: Still activating [unit]
- **WHEN** two components activate, the longer one for 2.3 seconds
- **THEN** the facts read "2 still activating, longest 2.3 s"

#### Scenario: Nothing special [unit]
- **WHEN** no component is activating and no plugin is known
- **THEN** none of these facts is drawn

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
- **THEN** its Components tile reads 3 and says nothing about attributes

#### Scenario: Errors [unit]
- **WHEN** the Problems list has 2 errors of components of the first app
- **THEN** the first section has a Problems tile with 2 and the second has none

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** the page header reads "Aurelia" and each app section shows its version

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree, and the route and route count from `getRouterSnapshot`; problems, recording states and frames SHALL come from the panel shell. Package versions SHALL come from devtools-settings "Exact Aurelia version when proven".

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`

### Requirement: Facts per app
The tiles SHALL hold Components (counted as the Components status bar does), Routes (the route count and current path, for the app whose router the panel reads), Store (the count, and the names from two stores on) and Problems (as many as the Problems tab lists). A single app SHALL own every problem of the page; with several, an app owns those of its components. Plugins SHALL be listed below only when some are detected.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Store or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store tile reads 2 with "default, cart", and with only `default` 1 without a detail

### Requirement: Exact version in the app header
When the exact Aurelia version is proven (devtools-settings "Exact Aurelia version when proven" and "Version proof belongs to the app"), the heading of the page SHALL read "Aurelia <version>" with the same title. Without proof it SHALL show "Aurelia N" with a title that says why in one sentence. With apps of both majors each app's own header SHALL show it instead, muted.

#### Scenario: Proven version [e2e]
- **WHEN** the v2 fixture's entry script is served at a path naming `aurelia@<the fixture's aurelia version>` and the Overview is shown
- **THEN** the heading reads "Aurelia <that version>"

#### Scenario: Bundled fixture [e2e]
- **WHEN** the Overview is shown on the v1 or the v2 fixture as built
- **THEN** the heading reads "Aurelia 1" or "Aurelia 2", titled "No loaded file path or Vite dev server names one exact version."

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the Overview lists a bundled Aurelia 2 app of the top frame and DevTools also lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs` loaded by an iframe
- **THEN** the heading reads "Aurelia 2" and no exact version

#### Scenario: Two apps, one version [unit]
- **WHEN** the page holds two Aurelia 2 apps
- **THEN** the heading reads "Aurelia 2", titled "This page has more than one Aurelia 2 app, so the exact version of each is not certain."

### Requirement: Libraries of an app
Each app section SHALL list the proven packages of its major by name, to the right of the tiles, and below them when the panel is narrow. The title SHALL read "Libraries (N), all <version>" when all listed ones have Aurelia's version, else "Libraries (N)" with the version beside each one that differs, marked, and a title naming both. Without a library there SHALL be no title and no list.

#### Scenario: Same version [unit]
- **WHEN** Aurelia, kernel, state, i18n and router are proven as 2.0.0
- **THEN** the list reads "Libraries (3), all 2.0.0" and i18n, router, state without versions

#### Scenario: Mixed versions [e2e]
- **WHEN** Aurelia and state are 2.0.0 and router is 2.0.0-rc.2
- **THEN** the title reads "Libraries (2)", state has no version and router reads "2.0.0-rc.2", marked, with a title naming both versions

#### Scenario: Aurelia 1 [e2e]
- **WHEN** `aurelia-framework` 1.4.1, `aurelia-i18n` 4.0.4 and `aurelia-store` 1.7.0 are proven
- **THEN** the list reads "Libraries (2)", i18n 4.0.4 and store 1.7.0

## REMOVED Requirements

### Requirement: What the header says about the page
**Reason**: Chrome shows the address, and the way the page is served answers no question about Aurelia (user decision, rulings 14 and 19).
**Migration**: the version stands in the heading, see "Exact version in the app header".
