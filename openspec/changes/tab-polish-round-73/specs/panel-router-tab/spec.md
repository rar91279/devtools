## ADDED Requirements

### Requirement: History Details full text
Each History row's Details cell SHALL carry its full Details text as its title, so a cut-off text can be read on hover.

#### Scenario: Title [unit]
- **WHEN** a History row's Details read "8 ms · redirected from /old-users · by link or code"
- **THEN** its Details cell has that text as its title
