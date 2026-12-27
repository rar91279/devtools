## ADDED Requirements

### Requirement: Rules of a tab take effect
A tab's own styles SHALL NOT hold a declaration for a toolbar, a sub-tab bar or a text button that a shared rule of the same weight always beats.

#### Scenario: Jump to state [unit]
- **WHEN** the styles of the Store tab are read
- **THEN** they set no background for "Jump to state"
