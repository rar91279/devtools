## ADDED Requirements

### Requirement: Condition of if and switch in the snapshot
On Aurelia 2 the node of an `if` or `switch` with a bound value SHALL have `condition`, the expression as text with at most 200 characters, read from the controller the binding was created in, or, for a hidden `if` that no longer knows it, from the parent in the snapshot and its views. Parentheses around the whole expression SHALL be left out. A plain custom attribute with a bound value SHALL have no `condition`. Reading it SHALL NOT make the tree read noticeably slower.

#### Scenario: If inside a repeat [unit]
- **WHEN** `<user-card repeat.for="user of users" if.bind="user.active">` is rendered
- **THEN** every `if` node has the condition "user.active"

#### Scenario: If in a slot or a composed template [unit]
- **WHEN** an `if` lies in projected content, in the fallback content of an `au-slot` or in a template `au-compose` renders
- **THEN** its node has its condition

#### Scenario: If in a hidden, cached view [unit]
- **WHEN** the tree is read with cached components and an `if` lies in the hidden view of another `if`
- **THEN** its node has its condition

#### Scenario: No binding [unit]
- **WHEN** an `if` has a literal value or its binding is not found
- **THEN** the node has no `condition`

#### Scenario: Large tree [unit]
- **WHEN** `TREE_BENCH=1` reads 5,000 components with one `if` each, or 5,000 `if` side by side in one view
- **THEN** the median is at most 10 % above the one before the change, because the bindings of a controller are read once per tree read
