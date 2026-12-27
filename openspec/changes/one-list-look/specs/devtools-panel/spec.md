## ADDED Requirements

### Requirement: One list look
Every list and table of the panel, the tables of plugins in the inspector included, SHALL have rows of 20 px, a header in the toolbar colour and the normal font, the same line, hover and selection colours, the default cursor and the focus ring of the panel. A table row SHALL be higher only while a text in it wraps. Numbers and their headers SHALL be right-aligned.

#### Scenario: Tables [e2e]
- **WHEN** i18n, Validation and Memory show rows
- **THEN** each row is 20 px high and the header has the colour of the Timeline's header

#### Scenario: Numbers [unit]
- **WHEN** Resources, Store and Validation show a number column
- **THEN** cells and header have the class for numbers

#### Scenario: Shared class [unit]
- **WHEN** the templates of the tabs are read
- **THEN** every table, every row of a list box and every header with a Columns button has the shared class

### Requirement: One text line
Text in the code font and in the normal font SHALL stand on one line in the rows of lists, tables, trees and values.

#### Scenario: Both fonts in a row [e2e]
- **WHEN** a row of the Timeline, Services or a table mixes both fonts, or a value row shows its colon
- **THEN** the baselines of its texts are at most half a pixel apart

### Requirement: Trees beside lists
Trees and the rows of the Waterfall SHALL have the row height, colours, cursor and focus ring of the lists, without a line between the rows.

#### Scenario: Focus in the Profiler [unit]
- **WHEN** the styles of the tabs are read
- **THEN** no row has a focus ring in another colour than the shared one
