## ADDED Requirements

### Requirement: Dispatch in the event of a cause
The `event` of a cause SHALL name a handler that dispatches an action object with a text `type` as "dispatch <type>", before it is cut to 60 characters. Aurelia 1 and Aurelia 2.

#### Scenario: Type behind other fields [unit]
- **WHEN** a click runs `dispatch({ product: item.product, amount: 1, type: 'addLine' })`
- **THEN** the cause has `event: "click → dispatch addLine"`
