## ADDED Requirements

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

### Requirement: Aurelia links in the overview
The Overview tab SHALL end with one muted line of links, "Aurelia home page" (https://aurelia.io) and "Aurelia docs" (https://docs.aurelia.io, or https://aurelia.io/docs when every app is Aurelia 1), each opening in a new browser tab, also while no app has started.

#### Scenario: Links [e2e]
- **WHEN** the Overview is shown on the v2 and on the v1 fixture
- **THEN** the docs link goes to https://docs.aurelia.io and to https://aurelia.io/docs

#### Scenario: No app yet [unit]
- **WHEN** `getApps()` returns no app
- **THEN** both links are shown

## MODIFIED Requirements

### Requirement: One section per app
The Overview tab SHALL show one section per Aurelia app on the inspected page (or the selected frame), in start order, headed by the root component's name (with its host tag when it differs, or the host tag and "Not started" before the root exists) and "Aurelia N", followed by only the facts that exist. The tab SHALL NOT show "App N" titles, a Version row or "None" rows. Aurelia 1 and Aurelia 2.

#### Scenario: Two apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture with `?twoApps`
- **THEN** the first section is headed `app` and "Aurelia 2", a Route with the current path and the fixture's route count and the store `default`; the second is headed `second-app` and shows its Components row and no "No router" text; no text "App 1" or "None" is shown

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview tab is shown on the v1 fixture
- **THEN** the first section is headed by the root name and "Aurelia 1", a Route and the store `default`

#### Scenario: Counts [unit]
- **WHEN** an app's tree has 3 custom elements, 1 custom attribute and 1 template controller
- **THEN** its section says "3 components · 1 attribute", as the Components status bar counts them

#### Scenario: Errors [unit]
- **WHEN** `getErrorCounts()` reports 2 errors for a component of the first app
- **THEN** the first section shows "2 errors" with a link to Components and the second shows no error text

#### Scenario: Versions differ [unit]
- **WHEN** one app reports Aurelia 1 and another Aurelia 2
- **THEN** both headers show their version

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree the panel reads, the current route and route count from `getRouterSnapshot`, and errors from the existing `getErrorCounts`; recording states and frames SHALL come from the panel shell. Package versions SHALL come from devtools-settings "Exact Aurelia version when proven". The tab SHALL read when it is shown and when the tree changes, SHALL NOT poll and SHALL NOT add hook code.

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`

### Requirement: Exact version in the app header
When the exact Aurelia version is proven (devtools-settings "Exact Aurelia version when proven" and "Version proof belongs to the app"), that app's header SHALL show "Aurelia <version>", muted, with the same title. Without proof it SHALL show "Aurelia N" with a title that says why in one sentence. Aurelia 1 and Aurelia 2.

#### Scenario: Proven version [e2e]
- **WHEN** the v2 fixture's entry script is served at a path naming `aurelia@<the fixture's aurelia version>` and the Overview is shown
- **THEN** the app header shows "Aurelia <that version>"

#### Scenario: Bundled fixture [e2e]
- **WHEN** the Overview is shown on the v1 or the v2 fixture as built
- **THEN** the app header shows "Aurelia 1" or "Aurelia 2", titled "No loaded file path or Vite dev server names one exact version."

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the Overview lists a bundled Aurelia 2 app of the top frame and DevTools also lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs` loaded by an iframe
- **THEN** the app header shows "Aurelia 2" and no exact version

#### Scenario: Two apps, one version [unit]
- **WHEN** the page holds two Aurelia 2 apps
- **THEN** both headers show "Aurelia 2", titled "This page has more than one Aurelia 2 app, so the exact version of each is not certain."
