## ADDED Requirements

### Requirement: Default section states
Without a stored choice "Computed" SHALL be expanded, and "Dependency injection", "Reactivity" and "Internals" SHALL be collapsed. A state the user set SHALL be remembered and win.

#### Scenario: Fresh profile [unit]
- **WHEN** no choice is stored
- **THEN** "Computed" is expanded and "Dependency injection" is collapsed

#### Scenario: Stored choice [unit]
- **WHEN** the user expanded "Dependency injection" and closed "Computed" before
- **THEN** both keep that state

### Requirement: Dotted name opens its explanation
The name of a property that is marked as not observed or not read SHALL be a button. A click, or Enter on it, SHALL expand Reactivity and show and focus the sentence for that name, also when the section has rows for other names. When a row of the section gives the reason, that row SHALL take the focus instead. Enter on the row SHALL keep its meaning.

#### Scenario: Healthy component [unit]
- **WHEN** `counter` has rows in Reactivity and the user presses the dotted name `note`
- **THEN** Reactivity is expanded and holds the sentence for `note`, which has the focus

#### Scenario: Every dotted name [unit]
- **WHEN** a component has eight dotted names and the user presses the eighth
- **THEN** its sentence is shown

#### Scenario: Custom attribute [unit]
- **WHEN** the user presses the dotted name `value` of the custom attribute `tooltip`, and the component has a row `value` too
- **THEN** the sentence for `tooltip.value` has the focus, not that row

#### Scenario: Filter set [unit]
- **WHEN** the property filter hides Reactivity and the user presses a dotted name
- **THEN** the filter is cleared and the sentence has the focus

#### Scenario: By keyboard and mouse [e2e]
- **WHEN** the user clicks the name `note` of `counter`, or presses Enter on it, on the v2 and the v1 fixture
- **THEN** Reactivity is expanded and the sentence for `note` has the focus

## MODIFIED Requirements

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Computed (if any), Dependency injection, Custom attributes, Context, Route, Slots, Updates, Reactivity, plugin sections, a group "Internals" and Evaluate. Default states are in "Default section states". "Internals" SHALL name its sections in the header title and contain Controller, Lifecycle hooks, Scope chain, Definition and Template. The order SHALL be the same on every surface.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller or Lifecycle hooks header is visible, "Reactivity" follows "Updates" with `aria-expanded="false"`, "Internals" has `aria-expanded="false"` and the "Computed" header follows "Properties" and is expanded, and "Dependency injection" follows it with `aria-expanded="false"`

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

#### Scenario: Reactivity without Internals [unit]
- **WHEN** the stored sections hold `reactivity: true` and `internals: false`
- **THEN** Reactivity is expanded and its data flow is loaded, and Internals is collapsed

#### Scenario: No getters [unit]
- **WHEN** a component has no getters
- **THEN** no Computed header is shown and "Dependency injection" follows "Properties"

### Requirement: Empty Dependency injection
When the component injects nothing and the section has no error, the Dependency injection section SHALL NOT be shown. "Not available for this build." SHALL still show. With rows the section SHALL be collapsed, with their number in the header, until the user expands it; a state the user set SHALL be kept.

#### Scenario: First selection with nothing injected [unit]
- **WHEN** the inspector renders a component whose Injected services list is empty
- **THEN** there is no Dependency injection section

#### Scenario: Read failed [unit]
- **WHEN** reading the dependencies fails
- **THEN** the section shows the error with Retry

#### Scenario: Retry finds nothing [unit]
- **WHEN** Retry then finds that nothing is injected
- **THEN** the section is gone and the focus is on the inspector header

#### Scenario: One injected service [unit]
- **WHEN** a component injects one service and no choice is stored
- **THEN** the header reads "Dependency injection (1)" and the section is collapsed
