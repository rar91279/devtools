## ADDED Requirements

### Requirement: From an event to its handler
The detail of an event SHALL offer Sources and Editor (Alt+O, Alt+Shift+O) when its handler is a plain call and its component has that method, with the title "Open <method>() of <component> in Sources". Otherwise it SHALL have neither. Aurelia 1 and Aurelia 2.

#### Scenario: Plain call [unit]
- **WHEN** a click ran `increment()` of `counter`
- **THEN** Sources has the title "Open increment() of counter in Sources"

#### Scenario: No method [unit]
- **WHEN** the handler is `count = count + 1`, or the component has no such method, or the file was loaded
- **THEN** there is no Sources and no Editor button

#### Scenario: Method in Chrome [e2e]
- **WHEN** the user records a click on + and presses Sources in its detail, on both fixtures
- **THEN** Sources shows the file with `increment`
