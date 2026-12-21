## MODIFIED Requirements

### Requirement: Components search qualifiers
The Components search SHALL read `is:starred`, `is:activating`, `is:cached`, `has:errors`, `has:warnings`, `is:updated` and, outside regex mode, `-word` (exclude rows whose label or badge words match) as separate words, combined with the text search by AND, in one pass over the rows; an unknown `is:`/`has:` word SHALL show "Unknown filter <word>".

#### Scenario: Parser [unit]
- **WHEN** the search text is `is:starred -compose user`
- **THEN** the query has the qualifier `is:starred`, the exclusion `compose` and the text `user`

#### Scenario: Errors and updates [unit]
- **WHEN** the search is `has:errors`, then `is:updated`
- **THEN** only rows with an error badge, then only rows with an update count, match

#### Scenario: Exclusion keeps matching children [unit]
- **WHEN** the search is `-au-compose user`
- **THEN** `au-compose` rows are not matches but stay visible as ancestors of matching `user-card` rows

#### Scenario: Unknown qualifier [unit]
- **WHEN** the search is `is:foo`
- **THEN** "Unknown filter is:foo" is shown

#### Scenario: Errors in real DevTools [e2e]
- **WHEN** the user breaks `broken-widget` on the Aurelia 2 fixture and searches `has:errors`
- **THEN** the `broken-widget` row is a match

## ADDED Requirements

### Requirement: has:warnings qualifier
`has:warnings` SHALL match rows with the warnings badge. When it matches nothing, the no-match line SHALL end "Warnings are counted only while the Timeline records them."

#### Scenario: Warnings [unit]
- **WHEN** the search is `has:warnings` and one row has a "2 warnings" badge
- **THEN** only that row matches

#### Scenario: No warnings recorded [unit]
- **WHEN** the search is `has:warnings` and no row has a warnings badge
- **THEN** the no-match line ends "Warnings are counted only while the Timeline records them."

### Requirement: One search hint list
The search title, the unknown-filter line and the no-match line SHALL list the same search words, taken from one list.

#### Scenario: One hint list [unit]
- **WHEN** the search title, the line for `is:foo` and the no-match line for `zzz` are read
- **THEN** each lists `is:starred`, `is:activating`, `is:cached`, `has:errors`, `has:warnings`, `is:updated`, `sort:updates`, `file:<path>` and `-word`


### Requirement: No Expand toggle in the flat list
While the search holds `sort:updates`, the Components toolbar SHALL NOT render the Expand all / Collapse all button.

#### Scenario: Sorted by updates [unit]
- **WHEN** the search is `sort:updates`
- **THEN** there is no "Expand all" or "Collapse all" button, and it returns when the word is removed

### Requirement: Registered name words
A tree row and the inspector header of a component written under another tag SHALL show the registered name as "as <name>" after the written name, muted, not in parentheses. Stored star keys SHALL keep their format.

#### Scenario: Written tag [unit]
- **WHEN** a node has `name` "user-card" and `tag` "person-card"
- **THEN** its row reads "person-card" then "as user-card", and starring it stores the key `person-card (user-card)`
