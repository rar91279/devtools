## ADDED Requirements

### Requirement: Component search ignores case and hyphens
The Components search, Find, the `-word` exclusion and the Elements pane's Find component SHALL use one component-name matcher that ignores case and hyphens in the query and the name, so `UserCard` finds `<user-card>`. It SHALL match the written tag, the registered name and badge words, and mark the matched characters of the label. Regex mode SHALL NOT fold. Other tree filters SHALL keep plain matching. Aurelia 1 and 2.

#### Scenario: Class name finds the element [unit]
- **WHEN** the user searches `UserCard`, `userCard` or `user-card` in Components
- **THEN** the `user-card` rows match and the `<mark>` covers all of `user-card`

#### Scenario: Exclusion folds too [unit]
- **WHEN** the user searches `-UserCard`
- **THEN** the `user-card` rows are left out

#### Scenario: Regex unchanged [unit]
- **WHEN** regex is on and the user searches `UserCard`
- **THEN** `user-card` does not match

#### Scenario: Elements pane uses the same matcher [unit]
- **WHEN** the Elements pane's Find component searches `PersonCard` and the tree holds a component named `user-card` written as `person-card`
- **THEN** that component is listed, and the results are the first 20 matches in tree order

#### Scenario: Class name in Chrome [e2e]
- **WHEN** the user types `UserCard` in the Components search and in the Elements pane's Find component, on both fixtures
- **THEN** both list `user-card`
