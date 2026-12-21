## MODIFIED Requirements

### Requirement: Warnings chip and detail
The Layers toolbar SHALL show a chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds") after Errors. Warning rows SHALL use the `--warn` token for their left border, and a row with a count above 1 SHALL end with " (<n> times)", as every merged row does. Selecting one SHALL show "Open in Sources" for its site and the stack list, without the repeats "Warning detail without repeats" removes.

#### Scenario: Row and detail [unit]
- **GIVEN** a warnings row "Fixture warning: check" with `count: 2` and `detail.message` "[DEV:aurelia] Fixture warning: check"
- **WHEN** it is selected
- **THEN** the row title ends with " (2 times)", the Details have no Message fact and there is no "Printed" line

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the user presses the Aurelia 2 fixture's "Warn twice" button
- **THEN** the Warnings layer lists one row ending in "(2 times)"

## ADDED Requirements

### Requirement: Warning detail without repeats
A warning's Details SHALL NOT show a Message equal to the title once "[DEV:aurelia] " is stripped, SHALL NOT show a Code the title already contains, and SHALL NOT say how often it was printed (the title's "(<n> times)" says it).

#### Scenario: Code in the title [unit]
- **WHEN** a warning titled "AUR0001: ..." with `detail.code` "AUR0001" is selected
- **THEN** the Details show no Code fact

### Requirement: Error origin in words
An error row's Details SHALL name its origin as "Raised in" with "lifecycle hook", "navigation", "unhandled promise rejection" or "uncaught error", not as "Source" with the recorded value.

#### Scenario: Lifecycle error [unit]
- **WHEN** an error row with `detail.source` "lifecycle" is selected
- **THEN** the Details show "Raised in" "lifecycle hook" and no "Source" fact
