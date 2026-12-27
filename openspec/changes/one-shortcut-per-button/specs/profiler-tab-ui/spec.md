## MODIFIED Requirements

### Requirement: Interaction script file in the title
The Sources button of a slow interaction's longest script SHALL have the title "Open <name> in Sources (<file>) (Alt+O)" when the script has a URL, the file being the last path segment without query or fragment.

#### Scenario: Script file [unit]
- **WHEN** the selected interaction's longest script is `slowClick` from `http://localhost:4173/src/app.ts?t=1`
- **THEN** its Sources button title is "Open slowClick in Sources (app.ts) (Alt+O)"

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
