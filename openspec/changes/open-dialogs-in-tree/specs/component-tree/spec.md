## ADDED Requirements

### Requirement: Component of an open dialog
The tree snapshot SHALL list the component of each open dialog of `@aurelia/dialog` and `aurelia-dialog`, with everything below it, as a child of the root of the app that owns the dialog service, marked `dialog: true`. Opening and closing a dialog SHALL push a tree change like any other component. An app without a dialog service SHALL get the same snapshot as before.

#### Scenario: Dialog open [unit]
- **WHEN** the dialog service of an Aurelia 2 app holds one open dialog with `fixture-dialog`
- **THEN** the snapshot has `fixture-dialog` under the app root with `dialog: true`, and closing the dialog removes it

#### Scenario: Aurelia 1 [unit]
- **WHEN** the dialog service of an Aurelia 1 app holds one open dialog
- **THEN** its component is listed in the same way

#### Scenario: Picker [e2e]
- **WHEN** the user picks the text inside the open fixture dialog, on either fixture
- **THEN** the component in the dialog, or the one inside it that owns the text, is selected in the tree

## MODIFIED Requirements

### Requirement: Where hidden values are looked for
For item texts, hidden values SHALL be looked for in the repeated item, the repeat's local, every component whose template can be read around the repeat, the component and every component rendered inside it, and in the objects, lists and Maps in them, five levels deep. An instance of a class in a component's property SHALL NOT be entered, because it is often a service. An object with more than 100 hidden values below it SHALL leave the text out.

#### Scenario: Service in a property [unit]
- **WHEN** a component's property holds an instance of a class with a property `session`, and Hide values holds `session`
- **THEN** the component keeps its item text

#### Scenario: Passed under another name [unit]
- **WHEN** a parent with the property `password` passes it to a repeated component as `label.bind="password"`, and the component shows it
- **THEN** the component has no item text, for the panel and for an agent
