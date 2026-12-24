## ADDED Requirements

### Requirement: has:dirty qualifier
`has:dirty` in Find component SHALL match the components with a property that Aurelia polls (dirty checking), on Aurelia 1 and 2. The page SHALL be read only while the word is in the field: once when it is typed and after tree changes, in the top frame and in every expanded iframe. No getter SHALL run for it. When no component has such a property, the line SHALL say "No component has a dirty-checked property."

#### Scenario: Polled getter [unit]
- **WHEN** one of three components has a dirty-checked getter and the search is `has:dirty`
- **THEN** only that row matches

#### Scenario: Without the word [unit]
- **WHEN** the tree changes while the search is `user`
- **THEN** the hook call is not made

#### Scenario: Nothing polled [unit]
- **WHEN** the search is `has:dirty` and no component has a dirty-checked property
- **THEN** the line says "No component has a dirty-checked property."; with `has:dirty zzz` and a component that has one, the usual no-match line stays

#### Scenario: Page not readable [unit]
- **WHEN** the search is `has:dirty` and no frame answers
- **THEN** the line says "Could not read which components have a dirty-checked property."

#### Scenario: Names the inspector does not mark [unit]
- **WHEN** only a property whose name starts with `$` or `_` is polled
- **THEN** its component does not match

#### Scenario: Both fixtures [e2e]
- **WHEN** the user types `has:dirty` on the Aurelia 1 fixture and on the Aurelia 2 fixture
- **THEN** the matches are the components whose inspector marks a dirty-checked property

## MODIFIED Requirements

### Requirement: No-match text names the filter syntax
When the Components search matches nothing, the empty state SHALL read `No components match "<filter>". Try is:starred, is:activating, is:cached, has:errors, has:warnings, has:dirty, is:updated, sort:updates, file:<path> or -word.` with Clear search.

#### Scenario: No match [unit]
- **WHEN** the search is `zzz` and nothing matches
- **THEN** the empty state contains "has:errors" and a Clear search button

### Requirement: One search hint list
The search title, the unknown-filter line and the no-match line SHALL list the same search words, taken from one list.

#### Scenario: One hint list [unit]
- **WHEN** the search title, the line for `is:foo` and the no-match line for `zzz` are read
- **THEN** each lists `is:starred`, `is:activating`, `is:cached`, `has:errors`, `has:warnings`, `has:dirty`, `is:updated`, `sort:updates`, `file:<path>` and `-word`
