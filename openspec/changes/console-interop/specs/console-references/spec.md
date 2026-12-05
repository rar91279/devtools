## ADDED Requirements

### Requirement: inspectAurelia in the page
The hook SHALL define `inspectAurelia(target)` on the page window (non-enumerable, never replacing a page's own `inspectAurelia`). For an element it SHALL use the nearest component, for a view-model or a controller that component. It SHALL return "Selecting <name> in the Aurelia panel." and post an `inspect-request` event with the component id at once, outside the streaming gate.

#### Scenario: Element [unit]
- **WHEN** `inspectAurelia` is called with a button inside `user-card`
- **THEN** it returns "Selecting user-card in the Aurelia panel." and posts one batch with `{ kind: 'inspect-request', payload: { componentId } }`

#### Scenario: Page owns the name [unit]
- **WHEN** the page defined its own `inspectAurelia` before the hook installed
- **THEN** the page's function is kept

### Requirement: inspectAurelia errors
`inspectAurelia` SHALL return "inspectAurelia: this element is not inside an Aurelia component." for an element outside every component and "inspectAurelia: pass an element, a component view-model or a controller." for any other value, and SHALL post nothing.

#### Scenario: Plain object [unit]
- **WHEN** `inspectAurelia({})` is called
- **THEN** it returns "inspectAurelia: pass an element, a component view-model or a controller." and posts nothing

### Requirement: Log an expression
`logExpression(componentKey, expression)` SHALL evaluate the expression as Evaluate does and log the value to the page console with the expression as label (the page logger prefixes "[Aurelia DevTools]"), returning `{ ok: true }`, or the error without logging.

#### Scenario: Logged value [unit]
- **WHEN** `logExpression` runs `this.value` on a counter with value 3
- **THEN** the page logger receives "this.value" and 3
