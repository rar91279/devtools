## REMOVED Requirements

### Requirement: Aurelia 1 note
**Reason**: Aurelia 1 now emits Events and Components entries too (`aurelia1-performance-track`), so the note would be wrong.
**Migration**: None; the help line is the same on both versions ("Aurelia 1 tracks").

### Requirement: Aurelia 1 emits navigation and messages only
**Reason**: Replaced by "Aurelia 1 Components entries", "Aurelia 1 Events entries" and "Aurelia 1 tracks".
**Migration**: None.

## ADDED Requirements

### Requirement: Aurelia 1 Components entries
On an Aurelia 1 page, while on, each custom element SHALL produce a Components entry `<name> activate` from `bind` to the end of `attached` and `<name> deactivate` from `detached` to the end of `unbind`, with the v2 colours and the properties component, hook and id. Custom attributes and template controllers SHALL get no entries.

#### Scenario: v1 activation [unit]
- **WHEN** the setting is on and a v1 custom element `user-detail` runs `bind` and `attached`
- **THEN** one Components entry "user-detail activate" is emitted with properties component, hook and id, and a v1 custom attribute emits none

#### Scenario: Off [unit]
- **WHEN** the setting is off and a v1 controller binds and attaches
- **THEN** no entry is emitted

### Requirement: Aurelia 1 Events entries
On an Aurelia 1 page, while on, every event binding handler call SHALL produce an Events entry as on Aurelia 2, with the owning custom element as component.

#### Scenario: v1 click [unit]
- **WHEN** the setting is on and a v1 `click.trigger="increment()"` handler in `counter` runs
- **THEN** one Events entry "click → increment()" is emitted with component `counter`

### Requirement: Aurelia 1 tracks
On an Aurelia 1 page, Router entries SHALL stay zero-width marks for `pushState`, `replaceState` and `popstate`, Messages and Store entries SHALL be as on Aurelia 2, and the setting's help line SHALL be the same as on Aurelia 2.

#### Scenario: v1 help line [unit]
- **WHEN** the detected app is Aurelia 1 and the Settings page is open
- **THEN** the help line does not contain "Aurelia 1:" and the checkbox is enabled

#### Scenario: v1 fixture [e2e]
- **WHEN** the setting is on and the user navigates the v1 fixture to `/users/1` and presses `counter`'s "+"
- **THEN** the page's measures include "user-detail activate" on Components and "click → increment()" on Events
