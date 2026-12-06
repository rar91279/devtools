## ADDED Requirements

### Requirement: Use in Navigate
The route detail toolbar SHALL offer "Use in Navigate" after "Select in Components", which puts the selected route's path (the active route's resolved path, otherwise its pattern) into "Navigate to path" and focuses it. Shift+Enter in the route tree SHALL do nothing; double-click SHALL keep doing the same as the button.

#### Scenario: Use a route [unit]
- **WHEN** the active `users/:id` route (at `/users/2`) is selected and the user activates "Use in Navigate"
- **THEN** "Navigate to path" contains `/users/2` and has focus
