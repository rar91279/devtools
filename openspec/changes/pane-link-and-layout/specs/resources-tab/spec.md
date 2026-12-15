## ADDED Requirements

### Requirement: Resource facts keep their place
The Resource detail's Class, Registered in and Aliases rows SHALL have the same row height whether or not "Show in Services" is shown, and SHALL keep their DOM nodes and position across a resource list refresh and while the pointer is over the button.

#### Scenario: Refresh keeps the nodes [unit]
- **WHEN** a resource with a root container is selected and `refresh()` returns the same rows twice
- **THEN** the "Registered in" `dd` and its button are the same elements before and after

#### Scenario: No shift in Chrome [e2e]
- **WHEN** on the v2 fixture `counter-badge` is selected in Resources, the pointer rests on "Show in Services" and the page changes its tree 5 times
- **THEN** the button's bounding box never moves by more than 0.5 px and the "Registered in" row is as tall as the Class row (± 1 px)
