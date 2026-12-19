## MODIFIED Requirements

### Requirement: Warnings chip and detail
The Layers toolbar SHALL show a chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds") after Errors. Warning rows SHALL use the `--warn` token for their left border, and a row with a count above 1 SHALL end with " (<n> times)", as every merged row does. Selecting one SHALL show the message, "Printed once" or "Printed <n> times", "Open in Sources" for its site and the stack list.

#### Scenario: Row and detail [unit]
- **GIVEN** a warnings row "Fixture warning: check" with `count: 2`
- **WHEN** it is selected
- **THEN** the row title ends with " (2 times)" and the detail says "Printed 2 times"

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the user presses the Aurelia 2 fixture's "Warn twice" button
- **THEN** the Warnings layer lists one row ending in "(2 times)"

## ADDED Requirements

### Requirement: Event detail header
The event detail SHALL start with the selected row's full title as a wrapping header, followed by a muted line "<time> · <type word>", before the Event section, so a title cut in the row can be read in full.

#### Scenario: Event detail header [unit]
- **WHEN** an error row titled "AUR0000: fixture failure with a long message that the Event column cuts" is selected
- **THEN** the detail's first line is that full title and the next line holds its time and "Error"
