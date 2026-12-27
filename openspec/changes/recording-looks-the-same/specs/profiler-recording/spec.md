## MODIFIED Requirements

### Requirement: Profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL start profiling before the first custom element activates, so the app's first activation and its first requests are in the first activity. Without `profile: true` the flag SHALL not start profiling.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }`
- **WHEN** the hook installs and the root controller activates
- **THEN** `getProfilingStatus()` reports `recording: true` and the first activity holds the root `activate` span

#### Scenario: Reload and profile [e2e]
- **WHEN** the user presses "Reload and record" on the v2 fixture in real DevTools and then Stop
- **THEN** the first activity is "app activate" and contains the `app` activate row and the "Navigation to /" row

### Requirement: Aurelia 1 profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL catch the Aurelia 1 `Aurelia` instance when aurelia-framework sets `host.aurelia`, before the root is composed, and SHALL wrap that app's template compiles, routed view-models and controllers from there, so the root activation and its compile rows are in the first activity.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }` and fakes of aurelia-framework whose `_configureHost` sets `host.aurelia` before composing a root that binds and attaches
- **WHEN** the hook installs and the fake app starts
- **THEN** the first activity holds an `app` activate span and a "app template compiled" compile span, and `host.aurelia` is the `Aurelia` instance

#### Scenario: Reload and profile on Aurelia 1 [e2e]
- **WHEN** the user presses "Reload and record" on the Aurelia 1 fixture in real DevTools and then Stop
- **THEN** the first activity contains the `app` activate row and the "app template compiled" row; on the routed fixture it is named after the start page ("home-page activate"), because the router composes the start page before the root binds
