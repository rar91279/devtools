## ADDED Requirements

### Requirement: Expand click after a refresh
When the user opens a closed value and a refresh replaces the row, or the page's debug value behind it, while the value loads, the property list SHALL open the row now at the same path, asking once more with that row's debug id when it differs. If the answer is empty and no row with another debug id is at that path, or the second ask answers nothing too, the live region SHALL say "Couldn't open <name>: it changed while loading. Click again."

#### Scenario: Row replaced while loading [unit]
- **WHEN** a new pick of the same component replaces the clicked row with a new row (new debug id) before the answer arrives
- **THEN** the new row opens with the value read through its debug id

#### Scenario: Debug id replaced [unit]
- **WHEN** a refresh swaps a closed row's debug id between the render and the click and the old id answers nothing
- **THEN** one click opens the row through the new id

#### Scenario: Row gone [unit]
- **WHEN** the old id answers nothing and no row is at that path any more
- **THEN** the live region says "Couldn't open user: it changed while loading. Click again."

#### Scenario: Under CPU throttling [e2e]
- **WHEN** on the v2 fixture under 4x CPU throttling the user opens a closed value with one click, twenty times
- **THEN** the value opens each time
