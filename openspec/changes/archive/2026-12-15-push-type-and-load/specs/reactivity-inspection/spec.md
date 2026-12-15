## ADDED Requirements

### Requirement: Aurelia 1 child controllers read once per build
On Aurelia 1 one Data flow build SHALL walk the component's view for child controllers at most once and use that list for the Goes to hops of every property, with the same hops in the same order as a walk per property.

#### Scenario: Many properties [unit]
- **WHEN** an Aurelia 1 component with 30 properties and 5000 elements in its view is built
- **THEN** its view was scanned with `querySelectorAll` once and every property's Goes to hops equal the hops of a scan per property
