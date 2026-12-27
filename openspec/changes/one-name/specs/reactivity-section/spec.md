## MODIFIED Requirements

### Requirement: Hops select components
Each "<component>.<property>" hop SHALL be a button that selects that component and expands and focuses that property's row in its Reactivity section, announcing "Showing <property> of <component>". Callback and getter names SHALL be buttons named "Open <name> in Sources", except a getter with its own row (see "Reacts here goes to the getter row").

#### Scenario: Up the chain [e2e]
- **WHEN** the user activates "app.counter" in `counter`'s `value` row
- **THEN** `app` is selected and its `counter` row is expanded and focused
