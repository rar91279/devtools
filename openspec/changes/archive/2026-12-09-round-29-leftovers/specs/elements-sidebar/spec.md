## ADDED Requirements

### Requirement: Lifecycle hook classes and template in the Elements pane
The Elements pane SHALL show the same lifecycle hook class sub-rows and the same Open template entries as the panel for the selected Aurelia 2 component.

#### Scenario: user-detail in the Elements pane [e2e]
- **WHEN** the user selects `user-detail` in the Elements panel on the Aurelia 2 fixture
- **THEN** the pane's Lifecycle hooks read "also runs AuditHooks.loading()" and More actions lists Open template in Sources and Open template in editor
