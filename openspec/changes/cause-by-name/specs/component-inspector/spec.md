## MODIFIED Requirements

### Requirement: Updates by cause
Updates with the same cause and time SHALL stand under one head line "<time> <event> → <component>.<method>()", newest first, without the component when it is the selected one. The component SHALL be a link, the method SHALL have Sources and Editor. Without a readable handler the head line SHALL name the element as before, without a cause it SHALL be the time alone. The cause SHALL NOT be repeated on the rows. The head line SHALL link to its Timeline row, if any.

#### Scenario: One click [unit]
- **WHEN** a click that runs `increment()` causes three updates of `counter` at 12:08:01.926
- **THEN** one head line reads "12:08:01.926 click → increment()" and has three rows below

#### Scenario: No handler [unit]
- **WHEN** the cause has no handler
- **THEN** the head line reads "12:08:01.926 click button.save"

#### Scenario: Handler of another component [unit]
- **WHEN** `basket` is selected and a click ran `apply()` of `voucher-box`
- **THEN** the head line reads "click → voucher-box.apply()" and `voucher-box` selects that component
