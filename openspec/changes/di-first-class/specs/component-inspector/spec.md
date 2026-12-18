## MODIFIED Requirements

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Dependency injection, Custom attributes, Context, Route, Slots, Updates, plugin sections, a group "Internals" and Evaluate. "Internals" SHALL be collapsed by default, remembered, show the subtitle "Controller, lifecycle hooks, computed, reactivity, scope chain, definition, template" and contain those sections in that order. Lists SHALL render through `<property-list>`, Reactivity through `<tree-view>`.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller, Lifecycle hooks or Reactivity header is visible, "Internals" has `aria-expanded="false"` and the "Dependency injection" header follows "Properties" and is expanded

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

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
