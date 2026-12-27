## ADDED Requirements

### Requirement: Path and value of a change
A row that names a path and its value SHALL read "<path>: <value>".

#### Scenario: Added item [unit]
- **WHEN** an action added "item" at `items[0]`
- **THEN** the row reads `items[0]: "item"`
