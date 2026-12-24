## ADDED Requirements

### Requirement: has:dirty qualifier
`has:dirty` in Find component SHALL match the components with a property that Aurelia polls (dirty checking), on Aurelia 1 and 2. The page SHALL be read only while the word is in the field: once when it is typed and after tree changes. No getter SHALL run for it. When nothing matches, the line SHALL say "No component has a dirty-checked property."

#### Scenario: Polled getter [unit]
- **WHEN** one of three components has a dirty-checked getter and the search is `has:dirty`
- **THEN** only that row matches

#### Scenario: Without the word [unit]
- **WHEN** the tree changes while the search is `user`
- **THEN** the hook call is not made

#### Scenario: Both fixtures [e2e]
- **WHEN** the user types `has:dirty` on the Aurelia 1 fixture and on the Aurelia 2 fixture
- **THEN** the matches are the components whose inspector marks a dirty-checked property

## MODIFIED Requirements

### Requirement: One search hint list
The search title, the unknown-filter line and the no-match line SHALL list the same search words, taken from one list.

#### Scenario: One hint list [unit]
- **WHEN** the search title, the line for `is:foo` and the no-match line for `zzz` are read
- **THEN** each lists `is:starred`, `is:activating`, `is:cached`, `has:errors`, `has:warnings`, `has:dirty`, `is:updated`, `sort:updates`, `file:<path>` and `-word`
