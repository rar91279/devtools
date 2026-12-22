## ADDED Requirements

### Requirement: Key steps start from the rendered size
An arrow-key step SHALL start from the start pane's rendered size, so every step, the first included, changes it by exactly 16px (64px with Shift) unless clamped, also with classic scrollbars.

#### Scenario: First step after a measured size [unit]
- **GIVEN** the start pane renders at 171px while its stored ratio gives 178px
- **WHEN** the user presses ArrowDown once
- **THEN** the start pane is 187px
