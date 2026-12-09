## ADDED Requirements

### Requirement: Search cost stays flat
Repeating a Components search in one panel SHALL NOT get slower or keep more memory with each search; a tree with more rows than the virtual threshold (300) SHALL render only its shown rows while a search hides the others, and what matches, the order of matches and keyboard steps SHALL NOT change.

#### Scenario: Seven searches [e2e]
- **WHEN** the user sets the same search seven times on the v2 fixture's `?many=1000` page in one panel
- **THEN** the seventh search takes at most 25% longer than the first

#### Scenario: Only shown rows rendered [unit]
- **WHEN** a 2 000-node tree view gets 20 search changes and then a search that shows 12 rows
- **THEN** exactly those 12 rows are rendered and the 11 matches are counted

#### Scenario: Rendered rows keep their names [unit]
- **WHEN** a search matches a row that is then scrolled into the rendered window
- **THEN** the row has its `mark` around the match and its full `aria-label`
