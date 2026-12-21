## ADDED Requirements

### Requirement: Star title says its scope
The Star toggle's title SHALL read "Star every <name> on this site" or "Unstar every <name> on this site"; its accessible name SHALL stay "Star <name>".

#### Scenario: Title [unit]
- **WHEN** `user-card` is selected and not starred
- **THEN** the Star title reads "Star every user-card on this site" and the accessible name "Star user-card"
