## ADDED Requirements

### Requirement: Own plugins of an app
The Overview SHALL name after "Plugins" the panels that the Plugins tab lists, those of the app included, in its order and without i18n and Validation, each as a link that selects it there. The read SHALL run no code of a plugin. A built-in panel stands in the app that has it; an own one, whose app nobody knows, in the first app. Without a panel there SHALL be no line. Aurelia 1 and Aurelia 2.

#### Scenario: Own plugin [unit]
- **WHEN** the app registered the panel "Cart" and has dialogs
- **THEN** the line reads "Plugins Cart Dialogs" in the order of the Plugins tab, and Cart opens it there

#### Scenario: Two apps with panels [unit]
- **WHEN** the second app has dialogs and the page registered "Cart"
- **THEN** the first section lists Cart and the second Dialogs

#### Scenario: In Chrome [e2e]
- **WHEN** the Overview is shown on a fixture with an own plugin panel
- **THEN** its name is listed

## MODIFIED Requirements

### Requirement: Links from the overview
The name of an app SHALL be the button that selects its root component in Components; the tiles SHALL open Components, Router, Store and Problems; a plugin name SHALL select that plugin in the Plugins tab, titled "Show <name> in the Plugins tab", while that tab is shown, and be plain text otherwise. The buttons other than the tiles SHALL use the Components-header button style.

#### Scenario: Show root [unit]
- **WHEN** the user presses the name of the `second-app` section
- **THEN** the Components tab is shown with the `second-app` row selected

#### Scenario: Errors filter [unit]
- **WHEN** the user presses the Problems tile of an app
- **THEN** the Problems tab is shown

#### Scenario: Plugin links to their tabs [unit]
- **WHEN** the page has i18n, Validation and Cart, which has a panel
- **THEN** only "Cart" is listed, and it shows the Plugins tab with Cart selected

#### Scenario: No Plugins tab to open [unit]
- **WHEN** the plugin list holds Cart and the Plugins tab is left out
- **THEN** "Cart" is plain text without a button

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree, plugin names from `getPlugins`, and the route and route count from `getRouterSnapshot`; problems, recording states and frames SHALL come from the panel shell. Package versions SHALL come from devtools-settings "Exact Aurelia version when proven".

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`
