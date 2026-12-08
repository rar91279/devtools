## ADDED Requirements

### Requirement: Aurelia 1 profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL catch the Aurelia 1 `Aurelia` instance when aurelia-framework sets `host.aurelia`, before the root is composed, and SHALL wrap that app's template compiles, routed view-models and controllers from there, so the root activation and its compile rows are in the first activity.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }` and fakes of aurelia-framework whose `_configureHost` sets `host.aurelia` before composing a root that binds and attaches
- **WHEN** the hook installs and the fake app starts
- **THEN** the first activity holds an `app` activate span and a "app template compiled" compile span, and `host.aurelia` is the `Aurelia` instance

#### Scenario: Reload and profile on Aurelia 1 [e2e]
- **WHEN** the user presses "Reload and profile" on the Aurelia 1 fixture in real DevTools and then Stop
- **THEN** the first activity contains the `app` activate row and the "app template compiled" row; on the routed fixture it is named after the start page ("home-page activate"), because the router composes the start page before the root binds

### Requirement: Aurelia 1 start-up trap is narrow
The Aurelia 1 start-up trap SHALL define the written property unchanged, SHALL be removed after the first write, SHALL NOT be installed without the `profile: true` flag, and SHALL NOT be installed when `Node.prototype` already defines `aurelia`.

#### Scenario: Not armed [unit]
- **WHEN** the hook installs without the flag
- **THEN** `Node.prototype` has no `aurelia` accessor

#### Scenario: Page defines aurelia [unit]
- **WHEN** `Node.prototype` already has an own `aurelia` property at an armed install
- **THEN** it is left unchanged and the `aurelia-composed` adoption is used
