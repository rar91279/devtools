## ADDED Requirements

### Requirement: Used by
The registration detail SHALL show a "Used by" section listing the components of the selected app that declare the registration's key or hold its instance, each as a link "Select <name> in Components" followed by "declared" or "field <name>", read once when the registration is selected; with none it SHALL say "No component uses it." Aurelia 1 and Aurelia 2.

#### Scenario: Event aggregator [e2e]
- **WHEN** the user selects `IEventAggregator` in the v2 fixture's root container
- **THEN** "Used by" lists `counter` with "field ea", and activating it selects `counter` in Components

#### Scenario: Unused registration [unit]
- **WHEN** the consumers call returns an empty list
- **THEN** the section says "No component uses it."
