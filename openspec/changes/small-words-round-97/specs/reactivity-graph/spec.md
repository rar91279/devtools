## MODIFIED Requirements

### Requirement: Details on demand
The details SHALL be closed until a click or Enter on a box; a click on the empty canvas or Enter on the same box SHALL close them. Neither SHALL change the zoom. The graph SHALL move only as far as needed to keep the selected chain, or in a direction it does not fit in at least the selected box, beside the details, also when another box is chosen while they are open. Closing them SHALL not move it.

#### Scenario: Details on demand [unit]
- **WHEN** the graph opens, then the user clicks a box, then the empty canvas
- **THEN** no details column is shown, then it shows the box, then it is gone, the zoom did not change, and the position only as far as the details covered the chain

#### Scenario: Details by keyboard [e2e]
- **WHEN** a box has focus and the user presses Enter twice
- **THEN** the details open and close, and the focus stays on the box

#### Scenario: Chain under the details [e2e]
- **WHEN** the user clicks a box whose chain reaches into the place where the details open
- **THEN** the boxes of the chain stand beside the details, when they fit
