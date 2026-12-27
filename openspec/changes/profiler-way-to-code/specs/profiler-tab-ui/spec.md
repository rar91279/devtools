## ADDED Requirements

### Requirement: Way to the slow method
When the longest script of a slow interaction or long frame is a plain call of a method that exists on a known component, its line SHALL have Sources and Editor with the title "Open <call> of <component> in Sources", which open that method. The component of a long frame SHALL be that of the one slow interaction it overlaps; with none or more than one it SHALL have no such buttons.

#### Scenario: Slow click [unit]
- **WHEN** the longest script is "click → slowClick()" and the interaction belongs to `app`, which has `slowClick`
- **THEN** the Sources button has the title "Open slowClick() of app in Sources"

#### Scenario: Two interactions [unit]
- **WHEN** a long frame overlaps two slow interactions
- **THEN** its line has no buttons to a method

#### Scenario: Not on the component [unit]
- **WHEN** `app` has no member `slowClick`
- **THEN** there are no buttons to a method

### Requirement: What Ranked leaves out
When a handler or long frame of the shown recording lasted longer than the first row of Ranked, one line above the table SHALL read "Not ranked: <name> <ms>" with the longest one, its name a link that opens its activity. Otherwise there SHALL be no line. The Total header SHALL have the title "Hooks and updates. Event handlers are not included."

#### Scenario: Slow handler [unit]
- **WHEN** a click ran `slowClick()` for 300 ms and the first ranked component took 0.4 ms
- **THEN** the line reads "Not ranked: click → slowClick() 300 ms" and its link selects that activity

#### Scenario: Fast handler [unit]
- **WHEN** the first ranked component took longer than every handler
- **THEN** there is no such line

### Requirement: One time per activity
A row of the activity list SHALL show one time, with the title "<time> from the first event to the last update. The rows on the right show each part." followed by the longest frame when there is one. While Slow interactions is shown, the Waterfall and Ranked buttons SHALL NOT be rendered.

#### Scenario: Navigation with a long frame [unit]
- **WHEN** an activity took 2.8 ms and its longest frame 303 ms
- **THEN** the row shows "2.8 ms" only, and its title ends with "303 ms frame."

#### Scenario: Slow interactions [unit]
- **WHEN** the user opens Slow interactions
- **THEN** no view button is shown, and both are back with an activity
