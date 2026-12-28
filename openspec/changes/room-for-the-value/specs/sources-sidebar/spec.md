## ADDED Requirements

### Requirement: Narrow Sources pane keeps the value
Below 260 px of pane width the Sources pane SHALL hide the binding mode, "not bound" and "get" in value rows. The row's title SHALL hold these words at every width. The Elements pane and the panel SHALL keep them.

#### Scenario: Title [unit]
- **WHEN** a bindable row with the mode `twoWay` is rendered
- **THEN** its title names the mode

#### Scenario: Narrow pane [e2e]
- **WHEN** the Sources pane is 240 px wide and shows a component with a string bindable
- **THEN** the word of the mode is not visible and at least 6 characters of the value are
