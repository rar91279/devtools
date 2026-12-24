# overview-tab Specification

## Purpose

The Overview tab: a header for Aurelia with its version and links, then one section per Aurelia app on the page, named by its root, with tiles that open Components, Router, Store and Problems and the facts that exist, followed by a "This page" status list.

## Requirements

### Requirement: Overview header
The Overview SHALL start with the Aurelia logo, a heading with the Aurelia major, the headline of aurelia.io ("Simple. Powerful. Unobtrusive."), and links to the home page, the docs, the GitHub repository and the community, each opening in a new browser tab. Docs and repository SHALL be those of the major; with apps of both majors the heading SHALL read "Aurelia" and both docs links SHALL show. Nothing SHALL be loaded from the network.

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

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree, the route and route count from `getRouterSnapshot`, and the page address with one small read; problems, recording states and frames SHALL come from the panel shell. Package versions SHALL come from devtools-settings "Exact Aurelia version when proven".

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`

### Requirement: Facts per app
The tiles SHALL hold Components (components and attributes, counted as the Components status bar does), Routes (the route count and current path, for the app whose router the panel reads), Store (the count and names) and Problems (as many as the Problems tab lists). A single app SHALL own every problem of the page; with several, an app owns those of its components. Plugins SHALL be listed below only when some are detected.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows the Components tile, no Routes, Store or Plugins, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store tile reads 2 with "default, cart", and with only `default` 1 with "default"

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

### Requirement: Overview status bar
The Overview tab SHALL have no toolbar row. Its status bar items SHALL be "N apps" for the selected frame and, when apps run in other frames, "N in iframes" ("N in other frames" while an iframe is selected); the status bar SHALL hold the Overview's Refresh button (the shared `refresh-button`, "Refresh apps").

#### Scenario: Refresh in the bar [unit]
- **WHEN** the Overview tab is active on a page with 2 top-frame apps
- **THEN** the status bar reads "2 apps" and holds a "Refresh apps" button, and the tab has no `.pane-toolbar`

#### Scenario: Iframe selected [unit]
- **WHEN** an iframe with 2 apps is selected and the top frame holds 3
- **THEN** the status bar reads "2 apps" and "3 in other frames"

### Requirement: Overview empty text
When the page has no started app, the Overview SHALL say "No Aurelia app has started yet. Apps appear here when they start."

#### Scenario: No app yet [unit]
- **WHEN** `getApps()` returns no app
- **THEN** that text is shown

### Requirement: Overview facts inset
The Overview header, app names, tiles, facts and "This page" list SHALL start at the same left inset, with the content at most 960 px wide.

#### Scenario: One inset [e2e]
- **WHEN** the Overview shows the v2 fixture app, wide and at 320 px
- **THEN** the left edges of the logo, the section title, the first tile and the first fact label are equal, and nothing overflows

### Requirement: First-run hint
While it shows at least one app, the Overview tab SHALL show one line above the sections, "<picker key> picks a component. <palette key> finds any tab or component.", with the shortcut list's keys ("Alt+P"; "Ctrl+K", "Cmd+K" on macOS) and a "Dismiss" button ("Dismiss the hint"). Once the panel's picker starts, the palette opens or Dismiss is pressed, the line SHALL go for good, remembered in the preferences storage, with no setting.

#### Scenario: First open [unit]
- **WHEN** the Overview tab shows an app with no hint preference stored
- **THEN** it shows "Alt+P picks a component. Ctrl+K finds any tab or component." with "Dismiss the hint"

#### Scenario: Picker used [unit]
- **WHEN** the user starts the picker from the panel
- **THEN** the hint is gone and `au-devtools.panel.first-run-hint` is `false`

#### Scenario: Palette used [unit]
- **WHEN** the user opens the command palette with Ctrl+K
- **THEN** the hint is gone and stays gone in a new panel

#### Scenario: Dismiss [unit]
- **WHEN** the user activates "Dismiss the hint"
- **THEN** the hint is gone and stays gone in a new panel

#### Scenario: Real panel [e2e]
- **WHEN** a fresh profile opens the panel on the v2 fixture and presses Ctrl+K, closes the palette and reopens DevTools
- **THEN** the hint shows first and is gone after the palette was opened

### Requirement: Elements pane picker dismisses the first-run hint
Starting the picker in the Elements pane SHALL also store the first-run hint as dismissed, so the panel's Overview does not show it the next time the panel opens.

#### Scenario: Pane picker [unit]
- **WHEN** the user starts the picker in the Elements pane
- **THEN** `au-devtools.panel.first-run-hint` is `false`

### Requirement: Hydrated app
An app whose root controller has an SSR manifest (`ssrScope`, set by `Aurelia.hydrate()`) SHALL carry `hydrated: true` in `getApps`, and its Overview section header SHALL show the muted word "Hydrated" after the host tag. Other apps SHALL show no such word.

#### Scenario: Hydrated card [unit]
- **WHEN** `getApps` returns an app with `hydrated: true`
- **THEN** its card header reads "Hydrated", and a card for an app without the flag does not

#### Scenario: Hydrated fixture in Chrome [e2e]
- **WHEN** the Overview tab is shown on the fixture's `hydrate.html`
- **THEN** the `ssr-app` section header reads "Hydrated", and on `index.html` no section does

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

### Requirement: Libraries of an app
Each app section SHALL list under "Libraries" the proven packages of its major besides the one its header version comes from; without any the row SHALL be left out. Three or more of one version SHALL read "N packages, all <version>", with the list in the title. An Aurelia 2 package of another version than the app SHALL be set apart with the word "differs" and a title naming both. For Aurelia 1 only router, store, i18n, validation and dialog SHALL be listed, none marked.

#### Scenario: Same version [unit]
- **WHEN** Aurelia, state, i18n and router are proven as 2.0.0
- **THEN** the row reads "3 packages, all 2.0.0" and its title lists the three packages

#### Scenario: Mixed versions [e2e]
- **WHEN** Aurelia and state are 2.0.0 and router is 2.0.0-rc.2
- **THEN** the row reads "state 2.0.0" and, set apart, "router 2.0.0-rc.2 differs"

#### Scenario: Aurelia 1 [e2e]
- **WHEN** `aurelia-framework` 1.4.1, `aurelia-i18n` 4.0.4 and `aurelia-store` 1.7.0 are proven
- **THEN** the row reads "i18n 4.0.4 · store 1.7.0"

### Requirement: When the overview reads
The Overview tab SHALL read when it is shown and when the tree changes, and SHALL NOT poll or observe the page for it.

#### Scenario: Hidden tab [unit]
- **WHEN** another tab is shown
- **THEN** the Overview makes no read until it is shown

### Requirement: Unregistered elements
`getUnknownElements()` SHALL return hyphenated tags that a rendered Aurelia component's own template contains, that have no Aurelia custom element and no `customElements` definition, once per tag and component name with a count, at most 50. Content from `innerHTML`, content outside Aurelia views and the live page of an `enhance()` root SHALL NOT be returned. It SHALL run only when called.

#### Scenario: Missing import [unit]
- **WHEN** the template of `app` contains `<user-crad>` twice and nothing registers it, on Aurelia 1 and 2
- **THEN** the result is one entry with tag `user-crad`, component `app` and count 2

#### Scenario: Known elements [unit]
- **WHEN** the view holds a registered component, a defined web component, a containerless component, a component being removed or hidden from `$au` lookups, and an unknown tag set through `innerHTML`
- **THEN** the result is empty

#### Scenario: Quiet fixtures [e2e]
- **WHEN** `getUnknownElements()` runs on the unchanged Aurelia 2 and Aurelia 1 fixtures
- **THEN** the result is empty
