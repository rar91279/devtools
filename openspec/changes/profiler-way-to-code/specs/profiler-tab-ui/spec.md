## ADDED Requirements

### Requirement: Way to the slow method
When the longest script of a slow interaction or long frame is a plain call of a method that exists on a known component, its line SHALL have Sources and Editor with the title "Open <call> of <component> in Sources (Alt+O)", which open that method. The component of a long frame SHALL be that of the one slow interaction it overlaps; with none or more than one it SHALL have no such buttons.

#### Scenario: Slow click [unit]
- **WHEN** the longest script is "click → slowClick()" and the interaction belongs to `app`, which has `slowClick`
- **THEN** the Sources button has the title "Open slowClick() of app in Sources (Alt+O)"

#### Scenario: Two interactions [unit]
- **WHEN** a long frame overlaps two slow interactions
- **THEN** its line has no buttons to a method

#### Scenario: Not on the component [unit]
- **WHEN** `app` has no member `slowClick`
- **THEN** there are no buttons to a method

### Requirement: What Ranked leaves out
When a handler or long frame of the activities that Ranked shows lasted longer than its largest row, also without the component work inside it, one line above the table SHALL read "Not ranked: <name> <ms>" with the longest one, its name a link that opens its activity in the Waterfall. Otherwise there SHALL be no line. The Total header SHALL have the title "Hooks and updates. Event handlers are not included."

#### Scenario: Slow handler [unit]
- **WHEN** a click ran `slowClick()` for 300 ms and the first ranked component took 0.4 ms
- **THEN** the line reads "Not ranked: click → slowClick() 300 ms" and its link selects that activity

#### Scenario: Fast handler [unit]
- **WHEN** the first ranked component took longer than every handler
- **THEN** there is no such line

#### Scenario: Components did the work [unit]
- **WHEN** ten components of 29 ms each fill a handler of 300 ms
- **THEN** there is no such line

#### Scenario: Another activity [unit]
- **WHEN** Ranked shows only the activity before the slow click
- **THEN** there is no such line

### Requirement: One time per activity
A row of the activity list SHALL show one time, and the time SHALL have the title "<time> from the first event to the last update. The rows on the right show each part." followed by the longest frame when there is one. While Slow interactions is shown, the Waterfall and Ranked buttons SHALL NOT be rendered.

#### Scenario: Navigation with a long frame [unit]
- **WHEN** an activity took 2.8 ms and its longest frame 303 ms
- **THEN** the row shows "2.8 ms" only, and the title of the time ends with "303 ms frame."

#### Scenario: Slow interactions [unit]
- **WHEN** the user opens Slow interactions
- **THEN** no view button is shown, and both are back with an activity

## MODIFIED Requirements

### Requirement: Longest frame on the activity row
An activity whose longest long frame lasts longer than the activity SHALL show its time in the warn colour, and the accessible name and title of its row SHALL end with ", longest frame <ms> ms". Other activities SHALL have neither.

#### Scenario: Short activity, long frame [unit]
- **WHEN** an activity lasts 0.5 ms and has a 302 ms long frame
- **THEN** its time has the warn colour and its accessible name ends with ", longest frame 302 ms"

#### Scenario: Long activity [unit]
- **WHEN** an activity lasts 400 ms and its longest frame is 302 ms
- **THEN** its time has the usual colour and its accessible name names no frame
