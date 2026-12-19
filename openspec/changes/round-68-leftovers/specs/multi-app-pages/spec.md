## ADDED Requirements

### Requirement: Which selections widen the scope
A selection of another app's component from the picker or an in-panel link, or from the Elements panel while the Aurelia panel is hidden, SHALL widen the app scope to All apps; a selection DevTools makes itself while the Aurelia panel is shown SHALL keep the scope.

#### Scenario: DevTools selection keeps the scope [unit]
- **WHEN** the scope is `second-app`, the Aurelia panel is shown and DevTools selects `<body>`, which hosts `app` on Aurelia 1
- **THEN** the scope stays `second-app`

#### Scenario: Pick kept on Aurelia 1 [e2e]
- **WHEN** the user picks `second-app` on the v1 fixture with `?twoApps`, waits 2 s and opens Messaging
- **THEN** Subscribers shows only "App 2"
