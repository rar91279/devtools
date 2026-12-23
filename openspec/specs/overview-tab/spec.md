# overview-tab Specification

## Purpose

The Overview tab: one section per Aurelia app on the page, named by its root, with the facts that exist (current route, store, component counts, lifecycle errors, plugins) and links to the tabs that show more, followed by a "This page" status list.

## Requirements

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
- **THEN** its section says "3 components · 1 attribute", as the Components status bar counts them

#### Scenario: Errors [unit]
- **WHEN** `getErrorCounts()` reports 2 errors for a component of the first app
- **THEN** the first section shows "2 errors" with a link to Components and the second shows no error text

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** both headers show their version

### Requirement: Links from the overview
The Components counts text SHALL be the button that selects the app's root component in Components (no separate "Show root"); the route count and the store names SHALL link to the Router and Store tabs; the plugin names "i18n" and "Validation" SHALL link to their own tabs when shown and every other plugin name to the Plugins tab, each titled with its target tab; the error count SHALL open Components with the search `has:errors`. The buttons SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses the counts text in the `second-app` section
- **THEN** the Components tab is shown with the `second-app` row selected

#### Scenario: Errors filter [unit]
- **WHEN** the user presses "2 errors" in an app section
- **THEN** the Components tab is shown with the search text `has:errors`

#### Scenario: Plugin links to their tabs [unit]
- **WHEN** the app's plugins are i18n, Validation and Cart, and the i18n and Validation tabs are shown
- **THEN** "i18n" shows the i18n tab, "Validation" the Validation tab and "Cart" the Plugins tab

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree the panel reads, the current route and route count from `getRouterSnapshot`, and errors from the existing `getErrorCounts`; recording states and frames SHALL come from the panel shell. The tab SHALL read when it is shown and when the tree changes, SHALL NOT poll and SHALL NOT add hook code.

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`

### Requirement: Facts per app
Each app section SHALL list Route (the current path and the route count, for the app whose router the panel reads), Store (the store count and names, "1 store · default"), Components (components and attributes counted as the Components toolbar counts them, plus the app's lifecycle error count when above zero) and Plugins (only when some are detected). An app with neither router nor store SHALL show only its Components row, with no line saying so.

#### Scenario: Bare app [unit]
- **WHEN** an app has no router, no store and no plugins
- **THEN** its section shows Components, no Route, Store or Plugins row, and no "No router, no store" text

#### Scenario: Store count and names [unit]
- **WHEN** an app has the stores `default` and `cart`
- **THEN** its Store fact reads "2 stores · default, cart", and with only `default` it reads "1 store · default"

### Requirement: Page status in the overview
After the app sections the Overview tab SHALL show a "This page" list of only the states that are active: "Timeline is recording" (with a link to the Timeline), "Profiler is recording", and the apps in iframes (with the iframe labels). Lifecycle errors SHALL be shown only on the app sections. When none is active the "This page" section SHALL NOT be rendered. Each item SHALL carry its meaning in text; a coloured dot SHALL be decoration only.

#### Scenario: Quiet page [unit]
- **WHEN** no component has errors, neither tab records and the only frame is the top frame with 2 apps
- **THEN** no "This page" section and no "nothing recording" text is rendered

#### Scenario: Errors only on the app [unit]
- **WHEN** 2 components of the app have lifecycle errors and neither tab records
- **THEN** the app section shows "2 errors" and no "This page" section is rendered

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
The Overview facts SHALL start at the same left inset as the section header and the "This page" list.

#### Scenario: One inset [e2e]
- **WHEN** the Overview shows the v2 fixture app
- **THEN** the left edge of the first fact label equals the left edge of the section title text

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
When the exact Aurelia version is proven (devtools-settings "Exact Aurelia version when proven" and "Version proof belongs to the app"), the app header of that app SHALL show "Aurelia <version>" in the muted version slot with the same title, read when the Overview is shown. Without proof the header SHALL follow "One section per app". Aurelia 1 and Aurelia 2.

#### Scenario: Proven version [e2e]
- **WHEN** the v2 fixture's entry script is served at a path naming `aurelia@<the fixture's aurelia version>` and the Overview is shown
- **THEN** the app header shows "Aurelia <that version>"

#### Scenario: Bundled fixture [e2e]
- **WHEN** the Overview is shown on the v1 or the v2 fixture as built
- **THEN** the app header shows no version

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the Overview lists a bundled Aurelia 2 app of the top frame and DevTools also lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs` loaded by an iframe
- **THEN** the app header shows no exact version

