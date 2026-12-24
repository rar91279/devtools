## ADDED Requirements

### Requirement: Pause says what it does
The menu item "Pause when it changes" SHALL have the title "Pauses in Sources; the call stack shows the code that set it" and keep its name.

#### Scenario: Title [unit]
- **WHEN** the menu of an eligible row opens
- **THEN** the item has that title and its accessible name is "Pause when it changes"
