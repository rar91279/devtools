## MODIFIED Requirements

### Requirement: Kind chips with sampled and created counts
The kinds SHALL be one segmented group "Kind" (`text-btn` with `aria-pressed`, like Waterfall/Ranked). Each kind SHALL read "<label> (<created>)" for the last recording, the label alone when none was created, or "<label> (<kept> of <created>)" when fewer kept a stack because recording hit its limit (All: the sums). When the picked kind has no kept stack the graph SHALL say "<n> <kind> created, no stacks kept: recording hit its limit." or, with none created, "No <kind> created while recording.".

#### Scenario: Chips [unit]
- **WHEN** the recording created 4 views and kept 1 stack because it hit its limit, and created no bindings
- **THEN** the Views button reads "Views (1 of 4)", the Bindings button reads "Bindings", and every kind button is a `text-btn`

#### Scenario: Empty kind [unit]
- **WHEN** Views is picked, 4 views were created and no stack kept because recording hit its limit
- **THEN** the graph says "4 views created, no stacks kept: recording hit its limit."
