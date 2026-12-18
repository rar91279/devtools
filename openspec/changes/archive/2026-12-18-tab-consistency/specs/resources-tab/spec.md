## ADDED Requirements

### Requirement: Resources filter and counts
The "Filter resources" field SHALL follow `devtools-panel` "One filter field" (regex toggle, "N matches" announcement, Esc to clear and then to the list). The status bar SHALL show "N resources" for the listed rows and the match item while the filter has text.

#### Scenario: Regex [unit]
- **WHEN** the user turns on the regex toggle and types `^user-`
- **THEN** only resources whose name starts with `user-` are listed and the match item counts them

### Requirement: Framework match empty state
When the filter matches no app resource but matches framework resources while Framework is off, the list SHALL say `No app resources match "<text>". Aurelia has <n>.` with a button "Show framework resources" that presses Framework.

#### Scenario: Searching repeat [unit]
- **WHEN** Framework is off and the user filters `repeat`
- **THEN** the text names 1 Aurelia resource and pressing "Show framework resources" lists `repeat`

## MODIFIED Requirements

### Requirement: Resource detail
Selecting a row SHALL show a facts list (see `devtools-panel` "Detail facts") with Class, Registered in (with Show in Services on Aurelia 2) and Aliases only when the resource has aliases, and Open in Sources for the resource's class.

#### Scenario: Open the class [e2e]
- **WHEN** the user selects `user-card` and presses Open in Sources
- **THEN** Sources opens the `UserCard` class

#### Scenario: No aliases [unit]
- **WHEN** a resource without aliases is selected
- **THEN** the facts list has no Aliases row
