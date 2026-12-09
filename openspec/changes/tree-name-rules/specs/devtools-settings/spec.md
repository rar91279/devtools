## ADDED Requirements

### Requirement: Name rule in the Components tree group
The Components tree group SHALL offer a "Hide components whose name matches" checkbox with one text field for a case-insensitive regular expression, empty and off by default, kept and shared between the panel and the Elements pane like the other tree settings; an invalid expression SHALL show "Not a valid regular expression" under the field.

#### Scenario: Stored value from before [unit]
- **WHEN** a stored tree setting has no name rule fields
- **THEN** it parses with an empty rule that is off

#### Scenario: Field and error [unit]
- **WHEN** the user types `ux-(` into the field
- **THEN** "Not a valid regular expression" shows under it
