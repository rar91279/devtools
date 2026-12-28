## MODIFIED Requirements

### Requirement: Keyboard resize
Each resize handle SHALL be a `role="separator"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a label naming the column. ArrowLeft and ArrowRight SHALL step the width, Enter SHALL reset it to the default and Home SHALL set the smallest width, as on the divider of two panes.

#### Scenario: Arrow keys, Enter and Home [unit]
- **WHEN** the Type handle has focus and the user presses ArrowRight twice, then Enter, then Home
- **THEN** `aria-valuenow` grows by two steps, returns to the default width, and then equals `aria-valuemin`
