## ADDED Requirements

### Requirement: Route fact labels
The Route facts SHALL use sentence-case labels "Path", "Final path", "Component" and "Title", like the other tabs' facts. Params, Query params and Data SHALL keep the app's own keys as labels.

#### Scenario: Sentence case [unit]
- **WHEN** a route with path `users/:id`, component `user-detail` and title `User` is selected under the header name `users`
- **THEN** the Route facts read "Path users/:id", "Component user-detail" and "Title User"
