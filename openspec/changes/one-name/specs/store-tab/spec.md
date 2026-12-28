## MODIFIED Requirements

### Requirement: Dispatched from
The Store detail SHALL show a section "Dispatched from" after "Payload" for every action except the entries the extension adds itself (`@init`, `@attached`, `@import`, `@cleared`), listing the stack's frames, each with a Sources link and an icon-only Editor button (`nav-action`), with the first app frame first.

#### Scenario: Frame opens Sources [e2e]
- **WHEN** the setting is on and the user clicks the fixture's "Store add item from code", selects the action and activates its first frame
- **THEN** Sources shows a file ending in `store-panel.ts`

### Requirement: Action payload under Changes
The state pane SHALL show, in this order, Changes, Payload (open by default), Dispatched from and the state. The Payload SHALL leave out the `type` (or, without one, the `name`) whose value is the row label, and SHALL be hidden when nothing else is left. Aurelia 1 and Aurelia 2.

#### Scenario: Order [unit]
- **WHEN** a row with a payload and a previous state is selected
- **THEN** the sections are Changes, Payload (expanded), Dispatched from and the state tree, in this order

#### Scenario: Payload with only its type [unit]
- **WHEN** a row whose action is `{ type: 'increment' }` is selected
- **THEN** no Payload section is shown

#### Scenario: Label key left out [unit]
- **WHEN** a row whose action is `{ name: 'add', params: [1] }` is selected
- **THEN** the Payload lists only `params`
