## ADDED Requirements

### Requirement: Search cost stays flat
Repeating a Components search in one panel SHALL NOT get slower or keep more memory with each search; the search SHALL do display work (highlighted label parts, accessible names) only for rows it renders, and what matches, the order of matches and keyboard steps SHALL NOT change.

#### Scenario: Seven searches [e2e]
- **WHEN** the user sets the same search seven times on the v2 fixture's `?many=1000` page in one panel
- **THEN** the seventh search takes at most 25% longer than the first

#### Scenario: Nothing kept per search [unit]
- **WHEN** a 1 000-node tree view gets 20 search changes
- **THEN** the count of what the starting commit retained per search (row objects or observer subscriptions, as measured) is the same as after the first search

#### Scenario: Rendered rows keep their names [unit]
- **WHEN** a search matches a row that is then scrolled into the rendered window
- **THEN** the row has its `mark` around the match and its full `aria-label`
