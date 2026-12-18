## ADDED Requirements

### Requirement: No-match text names the filter syntax
When the Components search matches nothing, the empty state SHALL read `No components match "<filter>". Try is:starred, is:activating, is:cached, has:errors, is:updated or -word.` with Clear search.

#### Scenario: No match [unit]
- **WHEN** the search is `zzz` and nothing matches
- **THEN** the empty state contains "has:errors" and a Clear search button

### Requirement: Tree indent
Every `tree-view` row SHALL indent 12 px per level.

#### Scenario: Level 3 [unit]
- **WHEN** a tree renders a row at level 3
- **THEN** its left padding is 28 px

## MODIFIED Requirements

### Requirement: Expand all and Collapse all
The Components toolbar SHALL show one button that reads "Expand all" (title "Expand every row of the tree") while any row with children is collapsed, and "Collapse all" (title "Collapse every row below the app roots") otherwise. They SHALL change only which rows are expanded, without a call to the page, and announce "All rows expanded" or "All rows collapsed". When Collapse all hides the selected row, the selection SHALL move to its app root row.

#### Scenario: Expand all [unit]
- **WHEN** the user presses "Expand all"
- **THEN** every row with children has `aria-expanded="true"`, no host method was called and "All rows expanded" is announced

#### Scenario: Collapse all with a deep selection [unit]
- **WHEN** a `user-card` is selected and the user presses "Collapse all"
- **THEN** only app root rows are expanded and the app root row is selected
