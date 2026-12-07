## ADDED Requirements

### Requirement: Custom attribute bindables are editable
The Custom attributes section SHALL be editable like Bindables (single click, Enter, F2, More actions > Edit, nested Add and Delete), writing through the attribute's instance id, and read-only when the component is detached.

#### Scenario: Editable state [unit]
- **WHEN** the selected component has a `highlight` attribute and is attached, then detached
- **THEN** the attribute's property-list is editable, then read-only

#### Scenario: Edit highlight color [e2e]
- **WHEN** `shadow-card` is selected on the v2 fixture and its `highlight` `color` is edited to `red`
- **THEN** the attribute's host outline colour becomes red
