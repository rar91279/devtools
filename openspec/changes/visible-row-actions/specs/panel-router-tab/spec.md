## ADDED Requirements

### Requirement: Use in Navigate
The route detail toolbar SHALL offer "Use in Navigate" after "Select in Components", which puts the selected route's full path into "Navigate to path" and focuses it. Shift+Enter in the route tree SHALL do nothing; double-click SHALL keep doing the same as the button.

#### Scenario: Use a route [unit]
- **WHEN** the `users/:id` route is selected and the user activates "Use in Navigate"
- **THEN** "Navigate to path" contains `/users/:id` and has focus
