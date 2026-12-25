## ADDED Requirements

### Requirement: Template snapshot holds only what is shown
`getTemplateSnapshot` SHALL answer the bindings and the template controllers of a component and no field that no surface reads.

#### Scenario: Shape [unit]
- **WHEN** the snapshot of a component on Aurelia 1 and on Aurelia 2 is read
- **THEN** it has the keys `bindings` and `controllers` only, and a repeat item has `index` and `value`
