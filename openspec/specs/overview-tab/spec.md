# overview-tab Specification

## Purpose

The Overview tab: one card per Aurelia app on the page with its version, root, router, store, plugins and component counts, and links to the tabs that show more.

## Requirements

### Requirement: One card per app
The Overview tab SHALL show one card per Aurelia app on the inspected page (or the selected frame), in start order, titled "App N", with the Aurelia version, the root component's name and host tag, the router ("Router" with the route count, or "No router"), the store names (or "No store"), the detected plugins (i18n, dialog, validation, or "None") and the counts of custom elements and custom attributes in that app. Aurelia 1 and Aurelia 2.

#### Scenario: Two apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture with `?twoApps`
- **THEN** it shows "App 1" with root `app`, a router with the fixture's route count and the store `default`, and "App 2" with root `second-app`, "No router" and "No store"

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the Overview tab is shown on the v1 fixture
- **THEN** it shows "App 1" with Aurelia 1, a router and the store `default`

#### Scenario: Counts [unit]
- **WHEN** an app's tree has 3 custom elements and 1 custom attribute
- **THEN** its card says 3 custom elements and 1 custom attribute

### Requirement: Links from the overview
Each card SHALL have a "Show root" button that selects the app's root component in Components; the router and store values SHALL link to the Router and Store tabs when present. The buttons SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses "Show root" on "App 2"
- **THEN** the Components tab is shown with the `second-app` row selected

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, which SHALL also return per app whether it has a router, its store names and its detected plugins; roots and counts SHALL come from the component tree the panel reads. The tab SHALL read when it is shown and when the tree changes, and SHALL NOT poll.

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`
