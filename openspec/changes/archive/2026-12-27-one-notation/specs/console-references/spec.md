## MODIFIED Requirements

### Requirement: Log to console output
Each "Log to console" action SHALL make exactly one `console.log` call in the inspected page. The call SHALL carry a magenta `[Aurelia DevTools]` prefix, a plain-text label that starts with the component's name without brackets and the live value read in the page at the moment of the action. A `%` in the label SHALL print literally. The console used SHALL be the one present when the hook was installed, so a later page wrapper around `console.log` does not change the output.

#### Scenario: Logging a primitive property
- **GIVEN** `counter` is selected and its `count` is 3 in the page
- **WHEN** the user logs the `count` row
- **THEN** the page console gets one message whose text starts with `[Aurelia DevTools] counter.count` and whose last argument is `3`

#### Scenario: Value is live, not the panel copy
- **GIVEN** the inspector shows `count: 3`, and the page has since set `count` to 4 without the panel refreshing yet
- **WHEN** the user logs `count`
- **THEN** the logged value is `4`

#### Scenario: Objects log as the page object
- **WHEN** the user logs an object-valued row
- **THEN** the logged argument is the same object the page holds (identity), so the Console can expand it and store it as a global

#### Scenario: Nested rows log their own path
- **GIVEN** a property `user` is expanded and shows `profile.theme`
- **WHEN** the user logs the `theme` row
- **THEN** the label is `<element>.user.profile.theme`, array indices print as `[i]`, and the value is that nested value
