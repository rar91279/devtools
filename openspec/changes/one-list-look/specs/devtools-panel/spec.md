## ADDED Requirements

### Requirement: One list look
Every list and table of the panel SHALL have rows of 20 px, a header in the toolbar colour and the normal font, the same line, hover and selection colours, the default cursor and the focus ring of the panel. Numbers and their headers SHALL be right-aligned. Text in the code font and in the normal font SHALL stand on one line.

#### Scenario: Tables [e2e]
- **WHEN** i18n, Validation and Memory show rows
- **THEN** each row is 20 px high and the header has the colour of the Timeline's header

#### Scenario: Numbers [unit]
- **WHEN** Resources, Store and Validation show a number column
- **THEN** cells and header have the class for numbers
