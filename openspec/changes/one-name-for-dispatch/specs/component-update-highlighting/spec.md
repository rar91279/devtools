## ADDED Requirements

### Requirement: Dispatch in the event of a cause
The `event` of a cause SHALL name a handler that dispatches an action object with a text `type` as "dispatch <type>", before it is cut to 60 characters. A call of the component's own `dispatch` method that fits in 60 characters SHALL stay as it is written: the panel shows it with the same words and can open the method. Aurelia 1 and Aurelia 2.

#### Scenario: Type behind other fields [unit]
- **WHEN** a click runs `dispatch({ product: item.product, amount: 1, type: 'addLine' })`
- **THEN** the cause has `event: "click → dispatch addLine"`

#### Scenario: Call that fits [unit]
- **WHEN** a click runs `dispatch({'type':'addLine'})`
- **THEN** the cause keeps this call, the panel reads "click → dispatch addLine" and *Sources* opens `dispatch`
