## MODIFIED Requirements

### Requirement: Action payload under Changes
The state pane SHALL show, in this order, Changes, Action payload (open by default), Dispatched from and the state. The Action payload SHALL leave out the `type` (or, without one, the `name`) whose value is the row label, and SHALL be hidden when nothing else is left. Aurelia 1 and Aurelia 2.

#### Scenario: Order [unit]
- **WHEN** a row with a payload and a previous state is selected
- **THEN** the sections are Changes, Action payload (expanded), Dispatched from and the state tree, in this order

#### Scenario: Payload with only its type [unit]
- **WHEN** a row whose action is `{ type: 'increment' }` is selected
- **THEN** no Action payload section is shown

#### Scenario: Label key left out [unit]
- **WHEN** a row whose action is `{ name: 'add', params: [1] }` is selected
- **THEN** the Action payload lists only `params`
