## MODIFIED Requirements

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Dependency injection, Custom attributes, Context, Route, Slots, Updates, plugin sections, a group "Internals" and Evaluate. "Internals" SHALL be collapsed by default, remembered, show the subtitle "Controller, lifecycle hooks, computed, reactivity, scope chain, definition, template" and contain those sections in that order. Lists SHALL render through `<property-list>`, Reactivity through `<tree-view>`.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller, Lifecycle hooks or Reactivity header is visible, "Internals" has `aria-expanded="false"` and the "Dependency injection" header follows "Properties" and is expanded

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

### Requirement: Show an injected dependency in Services
In the Aurelia panel, the name of each dependency in the Dependency injection section's "Injected services" list (Aurelia 1 and Aurelia 2) SHALL be a link (title and `aria-label` "Show <name> in Services") that opens the Services tab at the container the row's "from" line names (the component's container when it names none) with that registration selected and focused; the row SHALL have no separate "Show in Services" button. The Elements pane SHALL show the name as plain text.

#### Scenario: Injected service selected [e2e]
- **WHEN** the user selects the fixture component that injects a service and activates the dependency's name on its row
- **THEN** the Services tab is active and the selected registration row names that service

#### Scenario: Name link calls Show in Services [unit]
- **WHEN** the inspector renders an injected dependency with `registrationName` `ScopedCounter` and name `NewInstance.of(ScopedCounter)` in the panel and the user clicks the name
- **THEN** `showRegistration` receives `ScopedCounter`, the row has one tab stop and no `dep-show` button exists

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane
- **THEN** the dependency name is plain text and no "Show <name> in Services" control exists

#### Scenario: Link follows the from line [unit]
- **WHEN** a row says "from Root" with the owner id of the app root and the user clicks its name
- **THEN** `showRegistration` is called with the app root's id, so the root container's registration is selected

## ADDED Requirements

### Requirement: Injected services in the inspector
The Dependency injection section SHALL show one list "Injected services": declared and held services merged, one row per key, with: the field name when a field holds it, the key names (linked to Services in the panel), "from <owner>" (a link selecting the owner when it has one) and the lifetime. When the list is empty the section SHALL say "Injects no services." and still show the Container hierarchy.

#### Scenario: Injected service found in a field [unit]
- **WHEN** the inspector renders a snapshot whose held services hold `ea` → `IEventAggregator` from Root, singleton
- **THEN** "Injected services" shows `ea`, `IEventAggregator`, "from Root · singleton"

#### Scenario: Nothing injected [e2e]
- **WHEN** the user selects `second-note` in the panel on the v2 fixture with `?twoApps`
- **THEN** the Dependency injection section says "Injects no services." and shows the container hierarchy Root > second-app > second-note

#### Scenario: resolve() component in the panel [e2e]
- **WHEN** the user selects `second-app` in the panel
- **THEN** "Injected services" lists `service` and `events`, and activating `IEventAggregator` opens the Services tab with that registration selected
