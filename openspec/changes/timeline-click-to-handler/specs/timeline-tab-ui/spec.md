## ADDED Requirements

### Requirement: From an event to its handler
The detail of an event SHALL offer Sources and Editor (Alt+O, Alt+Shift+O) when its handler is a plain call and its component has that method, with the title "Open <call> of <component> in Sources (Alt+O)", as in the Profiler. Otherwise it SHALL have neither, also without a known component, once the component is gone, on a row from before a reload and in a loaded file. Aurelia 1 and Aurelia 2.

#### Scenario: Plain call [unit]
- **WHEN** a click ran `increment()` of `counter`
- **THEN** Sources has the title "Open increment() of counter in Sources (Alt+O)"

#### Scenario: No method [unit]
- **WHEN** the handler is `count = count + 1`, or the component has no such method, or the file was loaded
- **THEN** there is no Sources and no Editor button

#### Scenario: Projected content [unit]
- **WHEN** the button stands in content projected into a component that has a method of the same name
- **THEN** the row never names that component, so the method of the wrong component is not offered

#### Scenario: Method in Chrome [e2e]
- **WHEN** the user records a click on + and presses Sources in its detail, on both fixtures
- **THEN** Sources shows the file with `increment`
