## ADDED Requirements

### Requirement: Per-binding stats in update spans
At Stop, each update span SHALL carry its component's bindings, longest first, at most 10, each with expression text (at most 120 characters), target when known (as the Components tab's recent updates name it), update count and time, plus the number left out. It SHALL be built from the stats kept while recording, with no new work per update. Saved profiles SHALL keep these fields.

#### Scenario: Top ten bindings [unit]
- **WHEN** an activity holds updates of 12 bindings of one component
- **THEN** its update span lists 10 bindings by time, longest first, and 2 left out

#### Scenario: Aurelia 1 expression [unit]
- **WHEN** an Aurelia 1 interpolation binding of `message` updates while recording
- **THEN** the update span lists it with the expression `message`

#### Scenario: Old profile [unit]
- **WHEN** a saved profile without binding fields is imported
- **THEN** it loads and its update rows show as before
