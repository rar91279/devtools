## ADDED Requirements

### Requirement: Superseded selections still fill a slot
Every component the user selects SHALL get its console slot in the order of selection, also when a later selection is made before the inspector shows the earlier one. The inspector SHALL still show only the last selection (component-tree-ui "The last tree choice wins").

#### Scenario: Selection eval records the reference [unit]
- **WHEN** `aui-1` and then `aui-2` are selected by key
- **THEN** each selection eval sent to the page records that component's console reference before it returns, and `onElementPicked` is called only with `aui-2` when the `aui-1` answer arrives last

#### Scenario: Fast clicks keep click order [e2e]
- **GIVEN** the fixture app is inspected through real DevTools
- **WHEN** the user clicks `counter` and then `app` in the panel tree without waiting for the inspector
- **THEN** `$au0.constructor.name` is the `app` class and `$au1.constructor.name` is the `counter` class
