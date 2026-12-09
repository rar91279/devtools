## ADDED Requirements

### Requirement: Drag on the ruler to zoom
Dragging across the waterfall's ruler SHALL show a band over the dragged range and, on release, SHALL zoom so the range fills the visible track, capped at 64x, with its start at the left edge; Esc during the drag SHALL cancel and a drag under 4 px SHALL change nothing. The ruler SHALL carry the title "Drag to zoom to a range".

#### Scenario: Quarter drag [unit]
- **WHEN** at zoom 1 the user drags from 25% to 50% of the track
- **THEN** the zoom is 4 and the 25% point is at the left edge, and the band is cleared

#### Scenario: Cap, short drag and Esc [unit]
- **WHEN** at zoom 32 the user drags over a quarter of the visible track, or the drag is 3 px, or Esc is pressed while dragging
- **THEN** the zoom stops at 64, or nothing changes, or nothing changes

#### Scenario: Drag in real DevTools [e2e]
- **WHEN** the user records an activity on the Aurelia 2 or the Aurelia 1 fixture and drags from 25% to 50% of the ruler
- **THEN** the band shows while dragging, the zoom is 4, Zoom out is enabled, the band is gone and the 25% point is at the left edge

### Requirement: Bars follow a panel resize
The waterfall bars SHALL keep their share of the track when the panel is resized.

#### Scenario: Resize [e2e]
- **WHEN** the user resizes the panel with an activity shown
- **THEN** each bar's left and width stay the same percentage of the track
