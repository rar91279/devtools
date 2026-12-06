## ADDED Requirements

### Requirement: Profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL start profiling before the first custom element activates, so the app's first activation and its first requests are in the first activity. Without `profile: true` the flag SHALL not start profiling.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }`
- **WHEN** the hook installs and the root controller activates
- **THEN** `getProfilingStatus()` reports `recording: true` and the first activity holds the root `activate` span

#### Scenario: Reload and profile [e2e]
- **WHEN** the user presses "Reload and profile" on the v2 fixture in real DevTools and then Stop
- **THEN** the first activity is "Navigation to /" and contains `app` activate
