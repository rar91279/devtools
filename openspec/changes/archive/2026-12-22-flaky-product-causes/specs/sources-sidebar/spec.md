## ADDED Requirements

### Requirement: Paused component read when shown
When the Sources pane becomes visible while the page is paused, it SHALL read the paused component once, even if the pause came before the pane existed.

#### Scenario: Pane shown after the pause [unit]
- **GIVEN** the page paused in `home-page` before the pane was first shown
- **WHEN** the pane becomes visible
- **THEN** it shows `home-page` with the "Paused in" note, not the last selection
