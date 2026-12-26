## ADDED Requirements

### Requirement: Track updates turned off in the section
While the Updates section is open and Track updates is on, its heading SHALL have a button "Turn off" with the title "Turn off Track updates (Alt+U)", which sets Track updates off and never on. Otherwise the button SHALL NOT be there.

#### Scenario: On and open [unit]
- **WHEN** Track updates is on, the user opens Updates and presses "Turn off"
- **THEN** Track updates is off, "Track updates off" is announced and the section offers "Turn on"

#### Scenario: Closed [unit]
- **WHEN** Track updates is on and the section is closed
- **THEN** the heading has no "Turn off"

## MODIFIED Requirements

### Requirement: Evaluate suggests this
When Evaluate fails with "<name> is not defined" and the selected component has a property, a bindable or a getter `<name>`, the error SHALL read "<name> is not defined. Did you mean this.<name>?". The expression history SHALL be cleared when the inspected origin changes.

#### Scenario: Missing this [unit]
- **WHEN** Evaluate runs `value * 2` on a component with a property `value`
- **THEN** the error reads "value is not defined. Did you mean this.value?"

#### Scenario: Unknown name [unit]
- **WHEN** Evaluate runs `nope + 1` and the component has no `nope`
- **THEN** the error reads "nope is not defined"

#### Scenario: Other app [unit]
- **WHEN** the inspected origin changes
- **THEN** the expression history is empty

#### Scenario: Getter [unit]
- **WHEN** Evaluate runs `doubled + 1` on a component with a getter `doubled`
- **THEN** the error reads "doubled is not defined. Did you mean this.doubled?"

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Computed (if any), Dependency injection, Custom attributes, Context, Route, Slots, Updates, Reactivity, plugin sections, a group "Internals" and Evaluate. "Reactivity" and "Internals" SHALL be collapsed by default and remembered. "Internals" SHALL name its sections in the header title and contain Controller, Lifecycle hooks, Scope chain, Definition and Template. The order SHALL be the same on every surface.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller or Lifecycle hooks header is visible, "Reactivity" follows "Updates" with `aria-expanded="false"`, "Internals" has `aria-expanded="false"` and the "Computed" header follows "Properties", and "Dependency injection" follows it and is expanded

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

#### Scenario: Reactivity without Internals [unit]
- **WHEN** the stored sections hold `reactivity: true` and `internals: false`
- **THEN** Reactivity is expanded and its data flow is loaded, and Internals is collapsed

#### Scenario: No getters [unit]
- **WHEN** a component has no getters
- **THEN** no Computed header is shown and "Dependency injection" follows "Properties"

### Requirement: Scope chain section
Internals SHALL have a "Scope chain" subsection after Lifecycle hooks, loaded through `getScopeChain` with the other Internals sections (an Elements selection that is not a component asks with `{ nodeId }`) and hidden when the chain has only the component's own frame. It SHALL start with the intro copy of `design.md` ("Bindings on <name> look up names in these scopes, nearest first. …") and show one disclosure per frame at the same level, rows one indent step in, read-only, without a Log action.

#### Scenario: Hidden with one frame [unit]
- **WHEN** the chain has only the component's own frame
- **THEN** no "Scope chain" subsection is rendered

#### Scenario: Fixture user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture (default and production builds) and Internals > Scope chain is expanded
- **THEN** it lists `user-card view-model`, `repeat.for="user of users" · item 2 of 2` (the fixture has two users) and `app view-model`
