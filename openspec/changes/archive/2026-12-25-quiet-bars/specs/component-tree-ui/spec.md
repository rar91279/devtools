## MODIFIED Requirements

### Requirement: Components only switch
The panel's Components search row SHALL hold a chip "Components only" (`aria-pressed`, title "Components only: hide template controllers, custom attributes and framework elements"), as an icon only where the field would get narrower than 80 px beside its words. It SHALL be pressed when all three tree Hide settings are on; pressing or releasing it SHALL switch all three, stored in `au-devtools.tree.hide` like the Settings checkboxes. The Elements pane SHALL NOT show it.

#### Scenario: Narrow row [e2e]
- **WHEN** the search has text in a 280 px wide pane and "Components only" is pressed
- **THEN** the button stays in sight as its icon

#### Scenario: Check [unit]
- **WHEN** the user presses "Components only"
- **THEN** `au-devtools.tree.hide` is `{"templateControllers":true,"attributes":true,"framework":true}` and the chip has `aria-pressed="true"`

#### Scenario: Partly hidden [unit]
- **WHEN** only "Hide custom attributes" is on
- **THEN** "Components only" has `aria-pressed="false"`

#### Scenario: In Chrome [e2e]
- **WHEN** the user presses "Components only" on the Aurelia 2 fixture
- **THEN** no `if`, `repeat` or `au-viewport` row is left
