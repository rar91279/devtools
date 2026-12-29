## MODIFIED Requirements

### Requirement: Picker toggle button
The shell's existing disabled `[pick]` button (panel "Panel actions" toolbar and sidebar toolbar, never hidden in narrow layouts) SHALL be enabled to start and stop the page picker and reflect state with `aria-pressed` and the `.tool-btn.active` style. It SHALL be pressed, with the strip and the announcement, only after the page answered that it picks. Before that Escape, `[pick]` and a hidden surface SHALL still cancel. No second picker button is added.

#### Scenario: Toggle state
- **WHEN** `[pick]` is clicked
- **THEN** `startPicker()` is requested and, once it answered `true`, `[pick]` has `aria-pressed="true"`

#### Scenario: Before the page picks [unit]
- **WHEN** `[pick]` is clicked and `startPicker()` has not answered
- **THEN** `[pick]` is not pressed and nothing is announced; Escape then calls `stopPicker()`, and the late answer changes nothing
