## REMOVED Requirements

### Requirement: Tools write only one property
**Reason**: the user decided that agents may change the app behind one switch.
**Migration**: "What tools may change" and "Actions behind one switch".

## ADDED Requirements

### Requirement: What tools may change
Only `aurelia_set_property` and `aurelia_act` SHALL change app state, `aurelia_set_property` only one listed property. Only `aurelia_timeline` SHALL start or stop a Timeline recording, apart from the one that comes with a reload, only `aurelia_profiler` a Profiler recording, and only `aurelia_memory` a leak check. No tool SHALL navigate, click or pause the page; `aurelia_profiler` `start` with `reload` SHALL be the only one that reloads it. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

#### Scenario: Ten tools [unit]
- **WHEN** the discovery answer is read
- **THEN** it holds at most ten tools

### Requirement: Actions behind one switch
`aurelia_act` SHALL force and restore a branch, publish a message, dispatch a store action, run a validation and switch the locale, on Aurelia 1 and 2. While the setting "Let AI agents change the app" is off, which is the default, every action but `restore` SHALL do nothing and return an `error` that names the setting. Store actions and messages it causes SHALL say that they came from an agent.

#### Scenario: Off [e2e]
- **WHEN** the setting is off and an agent publishes a message, on both fixtures
- **THEN** the `error` names the setting and no message was published

#### Scenario: On [e2e]
- **WHEN** the user turns the setting on and the agent forces the `if` around `toggled-panel` to "Show" and restores it, on both fixtures
- **THEN** the panel appears and goes again

#### Scenario: Turned off again [unit]
- **WHEN** a branch is forced and the user turns the setting off
- **THEN** `restore` still works and `force` does not

#### Scenario: DevTools closed [unit]
- **WHEN** an agent forced a branch and DevTools closes
- **THEN** the branch is restored and the actions are off

#### Scenario: Wrong choice [unit]
- **WHEN** an agent forces an `if` to "Open"
- **THEN** the `error` names "Show" and "Hide" and nothing changes

### Requirement: What an action answers
An action that ran SHALL return `{ ok: true, next }`, where `next` is the call that shows the effect; `force` and `restore` SHALL add `force` with the choices and the forced one. An unknown choice, channel, Aurelia 1 action name or locale SHALL run nothing and return an `error` with the known names in a list beside it, not inside its text.

#### Scenario: Plugin not used by the app [unit]
- **WHEN** an agent runs `locale` in an app without the i18n plugin
- **THEN** the `error` says that the app does not use it

#### Scenario: Turned off while the script loads [unit]
- **WHEN** the user turns the setting off before the plugins script arrives
- **THEN** the `error` names the setting and nothing runs

#### Scenario: Wrong channel [unit]
- **WHEN** the setting is on and an agent publishes on `counter:chnged`
- **THEN** the `error` stands beside `channels`, which lists `counter:changed`, and nothing was published

#### Scenario: Form and locale [e2e]
- **WHEN** the setting is on and an agent runs `validate` for the form and `locale` with `de`, on both fixtures
- **THEN** the area `forms` lists the error of the empty field and the area `i18n` says `de`
