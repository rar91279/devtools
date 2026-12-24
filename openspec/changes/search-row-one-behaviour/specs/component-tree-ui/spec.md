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
The panel's Components search row SHALL hold a chip "Components only", below 320 px as an icon (`aria-pressed`, title "Components only: hide template controllers, custom attributes and framework elements"). It SHALL be pressed when all three tree Hide settings are on; pressing or releasing it SHALL switch all three, stored in `au-devtools.tree.hide` like the Settings checkboxes. The Elements pane SHALL NOT show it.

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
