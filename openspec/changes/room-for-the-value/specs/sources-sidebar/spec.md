## ADDED Requirements

### Requirement: Narrow Sources pane keeps the value
Below 260 px of pane width the Sources pane SHALL hide the binding mode, "not bound" and the kind of a Computed row ("get") in property rows, and give their room to the value; screen readers SHALL still get them. At every width and on every surface the title of the property's name SHALL hold the mode with its direction, "not bound (default value or a plain attribute)" or "Getter", unless its sentence already names the mode. The Elements pane and the panel SHALL keep the words.

#### Scenario: Title [unit]
- **WHEN** a bindable row with the mode `twoWay` is rendered
- **THEN** the title of its name reads "value", then "twoWay: parent ⇄ component" on the next line

#### Scenario: Not said twice [unit]
- **WHEN** a field that only the view writes has the mode `fromView`
- **THEN** the title is only "Written by the view (fromView); changing it in code updates nothing."

#### Scenario: Narrow pane [e2e]
- **WHEN** the Sources pane is 240 px wide and shows a component with a string bindable
- **THEN** the word of the mode is not visible and at least 6 characters of the value are
