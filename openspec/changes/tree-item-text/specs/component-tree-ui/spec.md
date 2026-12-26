## ADDED Requirements

### Requirement: Item text behind a repeated component
A row whose node has an item text SHALL show it muted behind the name, in the title and the accessible name, and badges SHALL keep their room. The tree search and the command palette SHALL find the row by it.

#### Scenario: User list [e2e]
- **WHEN** the tree shows the repeated `user-card` rows of either fixture
- **THEN** each has its own text behind the name

#### Scenario: Search [unit]
- **WHEN** the user searches "john"
- **THEN** the row `user-card` with "John Doe" is a match
