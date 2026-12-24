## MODIFIED Requirements

### Requirement: Expand all and Collapse all in the other trees
The search rows of Services, Resources, Messaging (Subscribers) and Router SHALL hold the same icon button while a row can expand, and the open Reactivity section SHALL hold one for its rows. Where nothing below the roots can collapse, Collapse all SHALL collapse the roots. In every pane the button SHALL always be visible while it applies.

#### Scenario: Flat groups [unit]
- **WHEN** only root rows have children and the user presses "Collapse all"
- **THEN** the roots are collapsed and the button reads "Expand all"

#### Scenario: Reactivity rows [unit]
- **WHEN** every Reactivity row is open and the user presses the button in the section header
- **THEN** every row is closed and the button reads "Expand all"

#### Scenario: With text [unit]
- **WHEN** the Services filter has text and the pane is wide
- **THEN** the button is still there and acts on the shown rows

### Requirement: Components only switch
The panel's Components search row SHALL hold a chip "Components only" (`aria-pressed`, title "Components only: hide template controllers, custom attributes and framework elements"), as an icon below 320 px and, while the search has text, below 480 px. It SHALL be pressed when all three tree Hide settings are on; pressing or releasing it SHALL switch all three, stored in `au-devtools.tree.hide` like the Settings checkboxes. The Elements pane SHALL NOT show it.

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
The Components search row SHALL hold one icon button (not while `sort:updates` is on) that is named "Expand all" while any row with children is collapsed, and "Collapse all" otherwise, with the name as its title, like the other trees. They SHALL change only which rows are expanded, without a call to the page, and announce "All rows expanded" or "All rows collapsed". When Collapse all hides the selected row, the selection SHALL move to its app root row.

#### Scenario: Expand all [unit]
- **WHEN** the user presses "Expand all"
- **THEN** every row with children has `aria-expanded="true"`, no host method was called and "All rows expanded" is announced

#### Scenario: Collapse all with a deep selection [unit]
- **WHEN** a `user-card` is selected and the user presses "Collapse all"
- **THEN** only app root rows are expanded and the app root row is selected
