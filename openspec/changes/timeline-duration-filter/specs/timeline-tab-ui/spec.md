## ADDED Requirements

### Requirement: Duration threshold in the filter
The Timeline filter SHALL read one duration token `>N`, `> N`, `>Nms` or `>=N` anywhere in its text and SHALL then show only rows whose duration is at least N milliseconds, hiding rows without a duration; the rest of the text SHALL filter as before, and a malformed token SHALL be plain text.

#### Scenario: Token forms [unit]
- **WHEN** the filter text is `click >5ms`, `>=2`, `> 5` or `>x`
- **THEN** the threshold is 5 with text `click`, 2, 5, and none with text `>x`

#### Scenario: Threshold hides short rows [unit]
- **WHEN** the rows last 2 ms, 8 ms and none, and the filter is `>5`
- **THEN** only the 8 ms row shows, also for rows that arrive while the filter is set

#### Scenario: Aurelia 2 threshold [e2e]
- **WHEN** on the v2 fixture the user records, clicks the slow button and the counter, and filters `>20`
- **THEN** only the slow button's row is listed

#### Scenario: Aurelia 1 threshold [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** only the slow button's row is listed

### Requirement: Row duration text
A Timeline row with a duration SHALL show it muted after its title in milliseconds with one decimal, and its accessible name SHALL include it.

#### Scenario: Muted duration [unit]
- **WHEN** a click row has a duration of 12.43
- **THEN** the row shows "12.4 ms" after its title and its label ends with ", 12.4 ms"
