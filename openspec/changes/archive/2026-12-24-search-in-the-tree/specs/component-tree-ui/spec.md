## MODIFIED Requirements
### Requirement: Panel search filters the tree in place
The panel search SHALL be an `input type=search` (`role=searchbox`) with `aria-controls` pointing at the tree and `aria-describedby` pointing at the count in its search row. After a 150 ms debounce it SHALL filter case-insensitively by name and badge words: matching rows get a `<mark>`, their ancestors stay visible and all other rows get `hidden`. The match count SHALL be in the search row, not in the status bar. Clearing SHALL restore the previous expanded state.

#### Scenario: Search for user
- **WHEN** the user types `user` into the panel search and waits 150 ms
- **THEN** `user-card` rows contain `mark`, the `repeat` and `app` rows are visible, the `counter` rows have `hidden`, and the count in the search row reads "2 matches" for the two fixture users

#### Scenario: No matches
- **WHEN** the user searches for `zzz`
- **THEN** the text `No components match "zzz".` and a "Clear search" button are shown, the count reads "No matches" and the step buttons are `aria-disabled`

#### Scenario: Keyboard from search
- **WHEN** the user presses Down in the search
- **THEN** focus moves to the current match row, else the first match, else the tree's tab stop

### Requirement: Find component steps through matches
While the search has text, the Components tab SHALL show ↑ and ↓ buttons (`aria-label` "Previous match" / "Next match", titles "Previous match (Shift+Enter)" / "Next match (Enter)"). Enter in the search box and the ↓ button SHALL select the match after the current one, Shift+Enter and ↑ the one before, wrapping at both ends (the shared `nextMatch` helper used by Find route).

#### Scenario: Cycling three matches
- **WHEN** three rows match and the user presses Enter four times, then Shift+Enter
- **THEN** the selection goes 1, 2, 3, 1 and then 3, and the count in the search row reads "1 of 3", "2 of 3", "3 of 3", "1 of 3"

#### Scenario: Empty search
- **WHEN** the search box is empty
- **THEN** no step buttons are rendered and the status bar shows the component count

### Requirement: Components only switch
The panel's Components search row SHALL end with an icon button (funnel) named "Components only" (`aria-pressed`, title "Components only: hide template controllers, custom attributes and framework elements"). It SHALL be pressed when all three tree Hide settings are on; pressing or releasing it SHALL switch all three, stored in `au-devtools.tree.hide` like the Settings checkboxes. The Elements pane SHALL NOT show it.

#### Scenario: Narrow row [e2e]
- **WHEN** the search has text in a 280 px wide pane and "Components only" is pressed
- **THEN** the button stays in sight

#### Scenario: Check [unit]
- **WHEN** the user presses "Components only"
- **THEN** `au-devtools.tree.hide` is `{"templateControllers":true,"attributes":true,"framework":true}` and the chip has `aria-pressed="true"`

#### Scenario: Partly hidden [unit]
- **WHEN** only "Hide custom attributes" is on
- **THEN** "Components only" has `aria-pressed="false"`

#### Scenario: In Chrome [e2e]
- **WHEN** the user presses "Components only" on the Aurelia 2 fixture
- **THEN** no `if`, `repeat` or `au-viewport` row is left

### Requirement: Expand all and Collapse all
The Components search row SHALL hold one icon button (not while `sort:updates` is on) that is named "Expand all" (title "Expand every row of the tree") while any row with children is collapsed, and "Collapse all" (title "Collapse every row below the app roots") otherwise. They SHALL change only which rows are expanded, without a call to the page, and announce "All rows expanded" or "All rows collapsed". When Collapse all hides the selected row, the selection SHALL move to its app root row.

#### Scenario: Expand all [unit]
- **WHEN** the user presses "Expand all"
- **THEN** every row with children has `aria-expanded="true"`, no host method was called and "All rows expanded" is announced

#### Scenario: Collapse all with a deep selection [unit]
- **WHEN** a `user-card` is selected and the user presses "Collapse all"
- **THEN** only app root rows are expanded and the app root row is selected

### Requirement: No Expand toggle in the flat list
While the search holds `sort:updates`, the Components search row SHALL NOT render the Expand all / Collapse all button.

#### Scenario: Sorted by updates [unit]
- **WHEN** the search is `sort:updates`
- **THEN** there is no "Expand all" or "Collapse all" button, and it returns when the word is removed
