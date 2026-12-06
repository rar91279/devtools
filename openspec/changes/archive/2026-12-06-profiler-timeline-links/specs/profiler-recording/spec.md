## ADDED Requirements

### Requirement: Profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL start profiling before the first custom element activates, so the app's first activation and its first requests are in the first activity. Without `profile: true` the flag SHALL not start profiling.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }`
- **WHEN** the hook installs and the root controller activates
- **THEN** `getProfilingStatus()` reports `recording: true` and the first activity holds the root `activate` span

#### Scenario: Reload and profile [e2e]
- **WHEN** the user presses "Reload and profile" on the v2 fixture in real DevTools and then Stop
- **THEN** the first activity is "app activate" and contains the `app` activate row and the "Navigation to /" row

## MODIFIED Requirements

### Requirement: Activity names
Each activity SHALL carry a trigger from its first record: `navigation` "Navigation to <path>", `event` "<type> → <method>()", `activation` "<name> activate", otherwise `updates` "Updates". An activity still named "Updates" SHALL take the name of the first navigation or activation recorded in it, so an app start opened by its root template compile is named after the root activation.

#### Scenario: Navigation trigger [unit]
- **WHEN** the first record of an activity is a navigation start to `/users/1`
- **THEN** its trigger is `{ kind: 'navigation', text: 'Navigation to /users/1' }`

#### Scenario: App start [unit]
- **WHEN** an activity opens with a template compile, then `app` activates and a navigation to `/` starts
- **THEN** its trigger is `{ kind: 'activation', text: 'app activate' }`
