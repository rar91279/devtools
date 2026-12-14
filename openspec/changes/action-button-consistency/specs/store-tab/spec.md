## MODIFIED Requirements

### Requirement: Dispatched from
The Store detail SHALL show a section "Dispatched from" after "Action payload" for every action except the entries the extension adds itself (`@init`, `@attached`, `@import`, `@cleared`), listing the stack's frames, each with a Sources link and an icon-only Editor button (`nav-action`), with the first app frame first.

#### Scenario: Frame opens Sources [e2e]
- **WHEN** the setting is on and the user clicks the fixture's "Store add item from code", selects the action and activates its first frame
- **THEN** Sources shows a file ending in `store-panel.ts`
