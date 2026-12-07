## ADDED Requirements

### Requirement: Show in Services on Aurelia 1
On Aurelia 1, a custom element's DI rows SHALL offer Show in Services, and the More actions item "Show in Services" (Alt+S) SHALL be shown, as on Aurelia 2.

#### Scenario: Shown [unit]
- **WHEN** the selected component is an attached Aurelia 1 custom element and the panel provides `showContainer`
- **THEN** the More actions menu has "Show in Services" and Alt+S calls it

#### Scenario: Dependency [e2e]
- **WHEN** on the v1 fixture the user selects `counter` and presses Show in Services on `EventAggregator`
- **THEN** the Services tab shows Root container with `EventAggregator` selected

#### Scenario: Own container [e2e]
- **WHEN** on the v1 fixture the user selects `service-scope` and presses Alt+S
- **THEN** the Services tab selects the `service-scope` container, which lists `ScopedCounter`
