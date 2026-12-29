## ADDED Requirements

### Requirement: Default content of an Aurelia 1 slot
On Aurelia 1 the bindings and child components in the shown default content of a `<slot>` SHALL count as those of the component whose template holds the slot, in the Data flow and in the template snapshot, after the bindings of its own view. The default content of a slot that shows other content, or that Aurelia makes but does not show because the slot hands its content on, SHALL NOT count.

#### Scenario: Text in the default content [unit]
- **WHEN** a slot of `help-panel` shows its default content `${hint}`
- **THEN** Data flow lists the text under Goes to of `hint`, and the template snapshot has its row after the others

#### Scenario: Event in the default content [unit]
- **WHEN** the default content holds `click.trigger="close()"`
- **THEN** the snapshot has the event row, and the element in Elements names that binding

#### Scenario: Filled slot [unit]
- **WHEN** the page gives the slot its own content
- **THEN** nothing of the default content is listed

#### Scenario: Default shown in the slot of another component [unit]
- **WHEN** `<slot name="body" slot="body">` stands in another component and its default content is on the page
- **THEN** its bindings are listed

#### Scenario: Both sections in Chrome [e2e]
- **WHEN** a component with a bound default content is selected on the Aurelia 1 fixture
- **THEN** Template and Reactivity list the binding
