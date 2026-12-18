## ADDED Requirements

### Requirement: Getter-only Computed values
A Computed row with only a getter SHALL follow the setter rule: when Aurelia already runs the getter (Aurelia 1 `@computedFrom`, Aurelia 2 an observed accessor or `getObserver`) it SHALL show the value read on section load; otherwise it SHALL show the "(…)" Read button that runs the getter on request. Aurelia 1 and Aurelia 2.

#### Scenario: Observed getter [unit]
- **WHEN** the hook lists a getter-only accessor that Aurelia observes and whose value is 4
- **THEN** the row shows 4 and no Read button

#### Scenario: Unobserved getter [unit]
- **WHEN** the hook lists a getter-only accessor that Aurelia does not run
- **THEN** the row shows the "(…)" Read button and pressing it shows the value

### Requirement: Repeat context order
The repeat detail SHALL show the item value, `$index` and `$length` first, then one muted row with the flags that are true (`$first`, `$last`, `$middle`, `$even` or `$odd`).

#### Scenario: Second of three [unit]
- **WHEN** the repeat item at index 1 of 3 is shown
- **THEN** the detail reads the item, "$index 1", "$length 3", then a muted row "$middle $odd"

### Requirement: Section count slots
Plugin sections SHALL leave the header count slot empty. The Slots section SHALL show "<filled> of <total> filled" (title "<filled> of <total> slots have projected content").

#### Scenario: Slots [unit]
- **WHEN** a component has 2 slots and one has content
- **THEN** the Slots header reads "1 of 2 filled"

### Requirement: Default binding mode label hidden
A bound bindable whose binding uses `toView`, the default mode of a bindable, SHALL NOT show the mode label; the name's title SHALL keep the mode text ("value · toView: parent → component"). Other modes SHALL show the label as today, also for a bindable declared with another default mode, because the hook does not report the declared mode.

#### Scenario: Default toView [unit]
- **WHEN** a bindable with default mode toView is bound with `value.bind`
- **THEN** the row shows no "toView" label and its title contains "toView"

## MODIFIED Requirements

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Dependency injection, Custom attributes, Context, Route, Slots, Updates, plugin sections, a group "Internals" and Evaluate. "Internals" SHALL be collapsed by default, remembered, name its sections in the header title, not a visible subtitle, and contain those sections in that order. Lists SHALL render through `<property-list>`, Reactivity through `<tree-view>`.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller, Lifecycle hooks or Reactivity header is visible, "Internals" has `aria-expanded="false"` and the "Dependency injection" header follows "Properties" and is expanded

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded
