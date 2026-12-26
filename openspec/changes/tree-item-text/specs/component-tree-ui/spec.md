## ADDED Requirements

### Requirement: Item text behind a repeated component
A row whose component has an item text SHALL show it muted behind the name, in the title and the accessible name, and badges SHALL keep their room. The tree search and the command palette SHALL find the row by it. The panel SHALL ask for the texts after it has listed the rows, only in frames whose tree repeats a component, and SHALL keep the texts it has until the answer arrives.

#### Scenario: User list [e2e]
- **WHEN** the tree shows the repeated `user-card` rows of either fixture
- **THEN** they read "John Doe" and "Jane Smith" behind the name, and nothing once Hide values holds `name`

#### Scenario: Search [unit]
- **WHEN** the user searches "john"
- **THEN** the row `user-card` with "John Doe" is a match

#### Scenario: Command palette [e2e]
- **WHEN** the user presses Ctrl+K and types "john"
- **THEN** the row `user-card` is listed with "John Doe" in its detail
