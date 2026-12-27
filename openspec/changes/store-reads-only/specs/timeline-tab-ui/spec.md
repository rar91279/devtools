## MODIFIED Requirements

### Requirement: Names of DOM event rows
A DOM event row SHALL read "<event> → <handler>" with a named handler, else "<event> <target>", else the event type, in the list, the accessible name and the detail header. The stored title SHALL stay the event type, which exclude rules, saved files and copied rows use. The details SHALL have no Handler line when the name holds the handler.

#### Scenario: Named handler [unit]
- **WHEN** a row has the title `click` and the handler `addFromCode()`
- **THEN** it reads "click → addFromCode()" and its details have no Handler line

#### Scenario: No named handler [unit]
- **WHEN** a row has the title `click`, no handler and the target `button.store-code-btn`
- **THEN** it reads "click button.store-code-btn"

#### Scenario: Exclude rule [unit]
- **WHEN** the user stops recording `click` from the details of such a row
- **THEN** the rule holds the stored title `click`

#### Scenario: Dispatch from a template [unit]
- **WHEN** a row has the title `click` and the handler `dispatch({ type: 'increment' })` or the action object alone
- **THEN** it reads "click → dispatch increment" and its title holds the full text
