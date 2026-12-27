## ADDED Requirements

### Requirement: Component of an open dialog
The tree snapshot SHALL list the component of each open dialog of `@aurelia/dialog` and `aurelia-dialog`, with everything below it, as a child of the root of the app that owns the dialog service, marked `dialog: true`. An app without a dialog service SHALL get the same snapshot as before.

#### Scenario: Dialog open [unit]
- **WHEN** the dialog service of an Aurelia 2 app holds one open dialog with `fixture-dialog`
- **THEN** the snapshot has `fixture-dialog` under the app root with `dialog: true`, and closing the dialog removes it

#### Scenario: Aurelia 1 [unit]
- **WHEN** the dialog service of an Aurelia 1 app holds one open dialog
- **THEN** its component is listed in the same way

#### Scenario: Picker [e2e]
- **WHEN** the user picks the text inside the open fixture dialog, on either fixture
- **THEN** the component in the dialog, or the one inside it that owns the text, is selected in the tree

### Requirement: Tree change of a dialog
Opening and closing a dialog SHALL push a tree change like any other component. A dialog that the app puts into an element outside its own host and not into the body SHALL be listed with the next tree read.

#### Scenario: Listed after its transition [unit]
- **WHEN** the dialog service lists a dialog 300 ms after its host came into the body
- **THEN** a tree change with its component follows

### Requirement: Hidden services around a repeat
When hidden values for item texts are looked for in a component around the repeat, an instance of a class under a hidden name SHALL NOT leave the texts out by itself, because it is often a service. The hidden values in it, also those in an object under a hidden name in it, SHALL be compared like any other.

#### Scenario: Service with a hidden name around the repeat [unit]
- **WHEN** the component whose template has the repeat holds an instance of a class in `sessionService`, and Hide values holds `session`
- **THEN** the repeated components keep their item texts

#### Scenario: Hidden value in such an instance [unit]
- **WHEN** that component passes `session.token` to a repeated component as `label.bind="session.token"`, `session` is an instance of a class, and Hide values holds `session` and `token`
- **THEN** the component that shows the token has no item text, and one that shows `session.user` keeps its text

## MODIFIED Requirements

### Requirement: Where hidden values are looked for
For item texts, hidden values SHALL be looked for in the repeated item, the repeat's local, every component whose template can be read around the repeat, the component and every component rendered inside it, and in the objects, lists and Maps in them, five levels deep. An instance of a class in a component's property SHALL NOT be entered, because it is often a service. An object with more than 100 hidden values below it SHALL leave the text out.

#### Scenario: Service in a property [unit]
- **WHEN** a component's property holds an instance of a class with a property `session`, and Hide values holds `session`
- **THEN** the component keeps its item text

#### Scenario: Passed under another name [unit]
- **WHEN** a parent with the property `password` passes it to a repeated component as `label.bind="password"`, and the component shows it
- **THEN** the component has no item text, for the panel and for an agent
