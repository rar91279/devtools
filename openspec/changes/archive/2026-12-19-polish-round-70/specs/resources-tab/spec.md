## ADDED Requirements

### Requirement: Resource detail header summary
The resource detail header SHALL show, after the resource name, one muted summary: the kind in words ("custom element", "custom attribute", "value converter", "binding behavior") and, for custom elements and custom attributes, how many are rendered now ("2 rendered", "not rendered"), joined with " · ".

#### Scenario: Rendered element [unit]
- **WHEN** `user-card` is selected and two are rendered
- **THEN** the header reads "user-card" and "custom element · 2 rendered"

#### Scenario: Converter [unit]
- **WHEN** a value converter is selected
- **THEN** the summary reads "value converter" with no count
