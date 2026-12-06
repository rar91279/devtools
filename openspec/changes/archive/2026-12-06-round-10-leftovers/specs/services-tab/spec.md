## ADDED Requirements

### Requirement: Created wording
A singleton's state SHALL be named "created" or "not created yet" everywhere the Services tab names it: the option's accessible name ("<name>, singleton, <origin>, created" or "…, not created yet"), the marker title ("Created" or "Not created yet"), the detail text "Not created yet. It is created the first time something resolves it." and the announcement "<name> created". The words "instantiated" and "not instantiated" SHALL not appear in the tab.

#### Scenario: Before first use [e2e]
- **WHEN** the fixture has not used `AuthService`
- **THEN** the root list has an option named "AuthService, singleton, app, not created yet"

#### Scenario: After first use [e2e]
- **WHEN** Playwright clicks the fixture's Log in button
- **THEN** within 3 seconds that option is named "AuthService, singleton, app, created" and "AuthService created" is announced
