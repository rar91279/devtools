## ADDED Requirements

### Requirement: Kinds in four role colours
The dot and border of a box SHALL use one of four role colours: source; bindable and property; getter, callback and watcher; page part, controller and child. The kind word SHALL be enough to tell the kind, also in forced colours.

#### Scenario: Forced colours [e2e]
- **WHEN** forced colours are on
- **THEN** every box shows its kind word in a system text colour

### Requirement: Opening zoom of the graph
The graph SHALL open at 100 %, or at the zoom that fits everything when that is at least 85 %. Text SHALL never be drawn below 10 px on opening. Boxes of one column SHALL start on one line and take one of four widths.

#### Scenario: Long chain [unit]
- **WHEN** a chain that would fit at 53 % is opened
- **THEN** it opens at 100 % with its first property in view

#### Scenario: Value changes [unit]
- **WHEN** a value gets two characters longer and still fits its width step
- **THEN** no box moves

## MODIFIED Requirements

### Requirement: Boxes and arrows
Each box SHALL show its kind, its name, its current value when known, and its reason when it is not observed, dirty-checked or one time. All boxes SHALL have one shape, with a word and a dot for the kind. An arrow SHALL name a binding mode that differs from the default, and `toView` only while its chain is lit. A value hidden by the Hide values pattern SHALL be hidden in the box, the details and the accessible name.

#### Scenario: Hidden value [unit]
- **WHEN** the component has `password` and the default pattern is on
- **THEN** its box, details and accessible name hold no part of the value

#### Scenario: Hidden key inside an object [unit]
- **WHEN** the preview of `login`, an object or a Map, shows the key `token`
- **THEN** its whole value reads "[hidden]"

#### Scenario: Very long value [unit]
- **WHEN** a property holds a string of 500,000 characters
- **THEN** its box, details and accessible name hold at most its first 300 characters and "…"

#### Scenario: Reason [unit]
- **WHEN** a getter is dirty-checked
- **THEN** its box says so in words

#### Scenario: Magenta means selected [unit]
- **WHEN** the graph shows a child component and nothing is selected or focused
- **THEN** no box or arrow uses the accent colour

### Requirement: Highlight and details
Hover and focus on a box SHALL highlight everything it comes from and everything it leads to; a focused or selected box SHALL also dim the rest. After a click or Enter a details column SHALL show the box with "Comes from", "Goes to" and "Leads to", and "Show row", which closes the view and focuses the row. A choice in the header SHALL switch between the whole component and the chain of one property.

#### Scenario: Highlight [unit]
- **WHEN** a getter box gets focus
- **THEN** its direct and indirect sources and effects are highlighted and other boxes are not

#### Scenario: Show row [e2e]
- **WHEN** the user activates "Show row" for `doubled`
- **THEN** the view closes and the `doubled` row has focus

#### Scenario: Details on demand [unit]
- **WHEN** the graph opens, then the user clicks a box, then the empty canvas
- **THEN** no details column is shown, then it shows the box, then it is gone, and the zoom and position did not change
