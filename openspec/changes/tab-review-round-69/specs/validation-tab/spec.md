## MODIFIED Requirements

### Requirement: Controller tables
The controller detail SHALL show, as collapsible sections with their row count in the count slot, a Fields table (Property, Element, Trigger, Rules, Ran: whether the field has validated once), an Objects table for objects added with `addObject`, a Rules table per property (rule by `messageKey`, sequence, tag, "when" when the rule has a condition), and an Errors table (Property, Message, Rule) from `results`. The Errors section SHALL come first and open when it has rows; Rules SHALL start closed.

#### Scenario: Required rule [e2e]
- **WHEN** the user selects the forms-page controller on the v2 fixture
- **THEN** Fields has `name` with Element `input.forms-name`, Trigger `focusout`, Rules `required`, and Rules lists `name` `1. required`

#### Scenario: Validation detail sections [unit]
- **WHEN** a controller with one field and one error is selected
- **THEN** the first section is "Errors" with the count 1, open, and the detail has no `h3`

## ADDED Requirements

### Requirement: Validation list keyboard
The controllers list SHALL be a keyboard listbox like the Plugins list: one Tab stop, Up and Down, Home and End move the selection, and it fills the pane width.

#### Scenario: Validation list keyboard [unit]
- **WHEN** the list holds two controllers, the first has focus and the user presses Down
- **THEN** the second controller is selected and shown, and only it has `tabindex="0"`

### Requirement: Way back to the component
The controller detail head SHALL start with "Select <component> in Components", which selects the controller's component in the Components tab, before Validate and Reset. An Errors row whose property has a Fields row with an element SHALL have Reveal in Elements.

#### Scenario: Way back to the component [unit]
- **WHEN** the user presses "Select forms-page in Components"
- **THEN** the Components tab is shown with the controller's component selected
