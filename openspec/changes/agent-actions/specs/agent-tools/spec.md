## REMOVED Requirements

### Requirement: Tools write only one property
**Reason**: the user decided that agents may change the app behind one switch.
**Migration**: "What tools may change" and "Actions behind one switch".

## ADDED Requirements

### Requirement: What tools may change
Only `aurelia_set_property` and `aurelia_act` SHALL change app state, `aurelia_set_property` only one listed property. Only `aurelia_timeline` SHALL start or stop a Timeline recording, only `aurelia_profiler` a Profiler recording, and only `aurelia_memory` a leak check. No tool SHALL navigate, click or pause the page; `aurelia_profiler` `start` with `reload` SHALL be the only one that reloads it. Errors SHALL be returned as `{ error }` objects. There SHALL be at most ten tools.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

#### Scenario: Ten tools [unit]
- **WHEN** the discovery answer is read
- **THEN** it holds at most ten tools

### Requirement: Actions behind one switch
`aurelia_act` SHALL force and restore an `if`, `switch` or `promise` branch, publish a message, dispatch a store action, run a validation and switch the locale, on Aurelia 1 and 2 as far as the version has it. While the setting "Let AI agents change the app" is off, which is the default, every action but `restore` SHALL do nothing and return an `error` that names the setting. Records it causes SHALL say that they came from an agent.

#### Scenario: Off [e2e]
- **WHEN** the setting is off and an agent publishes a message, on both fixtures
- **THEN** the `error` names the setting and no message was published

#### Scenario: On [e2e]
- **WHEN** the user turns the setting on and the agent forces the `if` around `toggled-panel` to "Show" and restores it, on both fixtures
- **THEN** the panel appears and goes again

#### Scenario: Turned off again [unit]
- **WHEN** a branch is forced and the user turns the setting off
- **THEN** `restore` still works and `force` does not

#### Scenario: Wrong choice [unit]
- **WHEN** an agent forces an `if` to "Open"
- **THEN** the `error` names "Show" and "Hide" and nothing changes
