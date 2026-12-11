## ADDED Requirements

### Requirement: More actions survives a fresh read
The inspector's More actions menu SHALL stay open when the inspector re-reads the component it shows, and SHALL close when another component is selected.

#### Scenario: Same component re-read [unit]
- **WHEN** More actions is open for `user-detail` and the inspector receives a fresh read of `user-detail`
- **THEN** the menu is still open

#### Scenario: Another component [unit]
- **WHEN** More actions is open for `user-detail` and `user-card` is selected
- **THEN** the menu is closed

#### Scenario: Elements pane selection [e2e]
- **WHEN** in the Elements pane the user selects `user-detail` and opens More actions right away
- **THEN** the menu stays open with its entries, in 12 of 12 runs
