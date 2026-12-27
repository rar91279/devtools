## MODIFIED Requirements

### Requirement: Way back to the component
The controller detail head SHALL start with "Select in Components" (`aria-label` "Select in Components: <component>", title "Select <component> in Components (Alt+C)"), which selects the controller's component in the Components tab, before Validate and Reset. An Errors row whose property has a Fields row with an element SHALL have Reveal in Elements.

#### Scenario: Way back to the component [unit]
- **WHEN** the user presses "Select in Components" (titled "Select forms-page in Components (Alt+C)")
- **THEN** the Components tab is shown with the controller's component selected
