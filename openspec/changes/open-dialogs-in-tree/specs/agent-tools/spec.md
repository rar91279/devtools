## MODIFIED Requirements

### Requirement: Component tree tool
`aurelia_component_tree` SHALL return the component ids, names, kinds and children for Aurelia 1 and Aurelia 2 apps, at most 2000 nodes with `truncated: true` past that. The component of an open dialog SHALL have `dialog: true`. With a non-empty optional `name` it SHALL instead return `matches`, a flat list of `{ id, name, kind }` for each component whose name contains `name`, case-insensitive, under the same 2000-node cap.

#### Scenario: Tree on both versions [e2e]
- **WHEN** an agent executes `aurelia_component_tree` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result holds the fixture's components with the same ids as the panel tree

#### Scenario: Find by name [unit]
- **WHEN** the tree holds `app`, `counter` and a nested `counter-badge`, and an agent executes `aurelia_component_tree` with `name` `COUNTER`
- **THEN** `matches` lists `counter` and `counter-badge` with their ids and kinds, and there is no `components` tree

#### Scenario: Open dialog [unit]
- **WHEN** the tree holds the component of an open dialog
- **THEN** its node has `dialog: true`, and its children do not

