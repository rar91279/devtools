## MODIFIED Requirements

### Requirement: An error of a handler names its component
An error thrown while an event handler of a template runs SHALL carry the component whose template holds the handler, also when it reaches the window later. With nested handlers the innermost SHALL count. A promise that the call in the template returned and that is rejected later SHALL name it too. The hook SHALL NOT handle the promise. Aurelia 1 and Aurelia 2.

#### Scenario: Throwing click [unit]
- **WHEN** a click handler in `counter` throws and the window reports the error
- **THEN** its entry names `counter`

#### Scenario: Unrelated error [unit]
- **WHEN** a timer throws after that click
- **THEN** its entry names no component

#### Scenario: In Chrome [e2e]
- **WHEN** a throwing button is clicked while DevTools is open, on both fixtures
- **THEN** the rows in Problems and in the Timeline name its component

#### Scenario: Async handler fails later [unit]
- **WHEN** `click.trigger="save()"` of `counter` returns a promise that is rejected after an await, on both versions
- **THEN** the entry with the source `promise` names `counter`, and the event `unhandledrejection` was still sent

#### Scenario: Promise nobody returned [unit]
- **WHEN** the handler starts a promise and does not return it
- **THEN** the entry names no component

#### Scenario: Handler behind a behavior [unit]
- **WHEN** the handler has `& debounce`
- **THEN** it works as before and the entry names no component

#### Scenario: Async in Chrome [e2e]
- **WHEN** an async handler fails while DevTools is open, on both fixtures
- **THEN** the row names its component
