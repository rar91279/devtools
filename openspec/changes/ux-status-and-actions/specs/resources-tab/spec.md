## MODIFIED Requirements

### Requirement: Resources counts in the status bar
The status bar SHALL show "N resources" for the listed rows (framework rows only while Framework is on), "N hidden" for the framework rows while Framework is off and hides some, and, while "Filter resources" has text, the match item first. The filter field SHALL have `aria-describedby="status-match"`.

#### Scenario: Filter [unit]
- **WHEN** the user types `card` and one listed resource matches
- **THEN** the status bar reads "1 match" and the unchanged "N resources"

### Requirement: Resource detail
Selecting a row SHALL show a facts list (see `devtools-panel` "Detail facts") with Class (only when the class has a name; no "(unknown)" row), Registered in (on Aurelia 2 the container name is the link to Services, with no separate Show in Services button) and Aliases only when the resource has aliases, and Sources and Editor for the resource's class as a pair; without a class both SHALL be disabled with the reason "The extension found no class for <name>, so there is nothing to open." in their title.

#### Scenario: Open the class [e2e]
- **WHEN** the user selects `user-card` and presses Open in Sources
- **THEN** Sources opens the `UserCard` class

#### Scenario: No aliases [unit]
- **WHEN** a resource without aliases is selected
- **THEN** the facts list has no Aliases row
