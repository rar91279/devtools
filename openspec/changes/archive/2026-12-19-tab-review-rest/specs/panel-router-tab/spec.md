## ADDED Requirements

### Requirement: Quiet hook rows
The Hooks section count stays in the faint section-count colour. The compact Sources button of a hook row SHALL be visible only while the row is hovered or has focus inside, staying in the tab order (opacity, not display). The Check match failure SHALL read "Could not check".

#### Scenario: Hidden until hover [unit]
- **WHEN** the route detail lists hook rows and none is hovered or focused
- **THEN** each row's Sources button is in the DOM and in the tab order, with zero opacity
