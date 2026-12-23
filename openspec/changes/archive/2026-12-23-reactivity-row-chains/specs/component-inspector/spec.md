## MODIFIED Requirements

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Dependency injection, Custom attributes, Context, Route, Slots, Updates, Reactivity, plugin sections, a group "Internals" and Evaluate. "Reactivity" and "Internals" SHALL be collapsed by default and remembered. "Internals" SHALL name its sections in the header title and contain Controller, Lifecycle hooks, Computed, Scope chain, Definition and Template. The order SHALL be the same on every surface.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller or Lifecycle hooks header is visible, "Reactivity" follows "Updates" with `aria-expanded="false"`, "Internals" has `aria-expanded="false"` and the "Dependency injection" header follows "Properties" and is expanded

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

#### Scenario: Reactivity without Internals [unit]
- **WHEN** the stored sections hold `reactivity: true` and `internals: false`
- **THEN** Reactivity is expanded and its data flow is loaded, and Internals is collapsed

### Requirement: Scope chain section
Internals SHALL have a "Scope chain" subsection after Computed, loaded through `getScopeChain` with the other Internals sections (an Elements selection that is not a component asks with `{ nodeId }`) and hidden when the chain has only the component's own frame. It SHALL start with the intro copy of `design.md` ("Bindings on <name> look up names in these scopes, nearest first. …") and show one disclosure per frame at the same level, rows one indent step in, read-only, without a Log action.

#### Scenario: Hidden with one frame [unit]
- **WHEN** the chain has only the component's own frame
- **THEN** no "Scope chain" subsection is rendered

#### Scenario: Fixture user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture (default and production builds) and Internals > Scope chain is expanded
- **THEN** it lists `user-card view-model`, `repeat.for="user of users" · item 2 of 2` (the fixture has two users) and `app view-model`
