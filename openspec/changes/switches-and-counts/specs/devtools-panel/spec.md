## ADDED Requirements

### Requirement: Counts have a title or a word
A count behind a title SHALL read "(<n>)" and SHALL be left out at zero. A count without a title SHALL have its word in the right number: "1 item", "1 subscriber", "1 app in iframes", "6 actions before reload". A number of stores SHALL be labelled "Stores".

#### Scenario: One row in a repeat [unit]
- **WHEN** a `repeat` renders one row
- **THEN** its text reads "1 item"

#### Scenario: Zero [unit]
- **WHEN** Memory has no subscriptions
- **THEN** its title reads "Subscriptions" without a number

#### Scenario: Received by [unit]
- **WHEN** a message had two subscribers
- **THEN** the header reads "Received by (2)"

## MODIFIED Requirements

### Requirement: One chip style
Every on/off filter in a tab toolbar SHALL be a `layer-chip` button with `aria-pressed`, in the colours of a pressed button while pressed and outlined while not, with the hover colour of a button, without a check glyph. A chip that shows a count SHALL be dimmed while the count is 0 and stay operable. A chip toolbar with fewer than 2 chips SHALL NOT be rendered; a single on/off filter SHALL be one chip without a toolbar.

#### Scenario: No check glyph [unit]
- **WHEN** any tab renders a pressed chip
- **THEN** the chip's text has no "✓" and no `.chip-check` element exists in the panel

#### Scenario: Zero count [unit]
- **WHEN** the Timeline Warnings chip counts 0 rows
- **THEN** it has the class `chip-empty` and can still be pressed
