## ADDED Requirements

### Requirement: Expand click after a refresh
When the user opens a closed value and the hook answers nothing because a refresh replaced the row's debug value, the property list SHALL ask once more with the debug id of the row now at the same path and open it. If no row is at that path, or the second ask answers nothing too, the live region SHALL say "Couldn't open <name>: it changed while loading. Click again."

#### Scenario: Debug id replaced [unit]
- **WHEN** a refresh swaps a closed row's debug id between the render and the click and the old id answers nothing
- **THEN** one click opens the row through the new id

#### Scenario: Row gone [unit]
- **WHEN** the old id answers nothing and no row is at that path any more
- **THEN** the live region says "Couldn't open user: it changed while loading. Click again."

#### Scenario: Under CPU throttling [e2e]
- **WHEN** on the v2 fixture under 4x CPU throttling the user opens a closed value with one click, twenty times
- **THEN** the value opens each time
