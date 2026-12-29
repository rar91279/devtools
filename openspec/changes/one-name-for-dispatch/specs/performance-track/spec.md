## MODIFIED Requirements

### Requirement: Events track
While on, every Aurelia event binding handler call (including `click.dispatch`) SHALL produce an Events entry from call to return, labelled `<event type> → <handler expression>` cut to 60 characters, or `<event type> → dispatch <type>` as in the Timeline, with color `primary`, tooltip `<type> on <target>`, and properties target, handler and component.

#### Scenario: Handler that throws
- **WHEN** a handler throws while the setting is on
- **THEN** an Events entry is still emitted for it and the error reaches the app unchanged ([unit])

#### Scenario: Dispatch [unit]
- **WHEN** a click runs `dispatch({ type: 'increment' })`
- **THEN** the entry is labelled "click → dispatch increment" and its property handler holds the full expression
