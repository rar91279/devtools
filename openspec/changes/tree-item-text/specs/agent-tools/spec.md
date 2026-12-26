## ADDED Requirements

### Requirement: Item text in the component tree tool
`aurelia_component_tree` SHALL answer the item text of a repeated component as `item`, and `name` SHALL find a component by it.

#### Scenario: Find by text [unit]
- **WHEN** an agent asks for the name "john"
- **THEN** `matches` holds the `user-card` with `item` "John Doe"
