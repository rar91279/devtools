## MODIFIED Requirements

### Requirement: Agent handlers loaded on demand
Handlers that only agent tools use MAY live in `build/hook-plugins.js`, which the first call that needs them loads. Hide values SHALL be applied to the values of the answer in `build/hook.js`, with the keys that are set when the handler has answered; item texts of the tree are hidden when read. The switch "Let AI agents change the app" SHALL be checked in `build/hook.js`, also after the script has loaded. Without the script, the tool SHALL say that the extension did not answer.

#### Scenario: First call loads the script [e2e]
- **WHEN** an agent reads the component tree on a page whose panel was never opened
- **THEN** the answer is the same as with the panel open, on Aurelia 1 and 2

#### Scenario: Hidden values stay hidden [unit]
- **WHEN** a handler answers a row with the value of a hidden key
- **THEN** the tool's answer holds "[hidden]" in its place

## ADDED Requirements

### Requirement: Item text in the component tree tool
`aurelia_component_tree` SHALL answer the item text of a repeated component as `item`, the same text as in the panel, and `name` SHALL find a component by it.

#### Scenario: Find by text [unit]
- **WHEN** an agent asks for the name "john"
- **THEN** `matches` holds the `user-card` with `item` "John Doe"
