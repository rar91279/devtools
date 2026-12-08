## ADDED Requirements

### Requirement: Hide values setting
Settings SHALL offer a text field "Hide values of keys matching" holding a case-insensitive pattern, by default `password|passwd|secret|token|authorization|api[-_]?key|cookie|session`. An empty field SHALL turn hiding off. An invalid pattern SHALL show "Not a valid pattern; still using the last one." and SHALL NOT be saved. The setting SHALL persist and apply on both surfaces.

#### Scenario: Default [unit]
- **WHEN** Settings opens on a fresh profile
- **THEN** the field holds the default pattern

#### Scenario: Invalid pattern [unit]
- **WHEN** the user types `token(`
- **THEN** the message shows and exports still hide `token` keys

### Requirement: Files and clipboard hide matching keys
Store Export, the inspector's Export, Messaging Copy and a property row's Copy as JSON SHALL replace the value of every key matching the pattern, at any depth, with `"[hidden]"`. Values shown in the panel and the Elements pane SHALL stay visible. Profiler Save SHALL NOT apply the pattern: a profile file holds only the file format's own keys, so a pattern such as `id` or `url` would only break the file.

#### Scenario: Store Export [e2e]
- **WHEN** the v2 fixture Store state holds `auth.token` and the user exports the state
- **THEN** the file holds `"token": "[hidden]"`

#### Scenario: Copy as JSON [unit]
- **WHEN** the user copies an object row holding `password: "x"`
- **THEN** the clipboard JSON holds `"password": "[hidden]"`

#### Scenario: Hiding off [e2e]
- **WHEN** the field is empty and the state is exported
- **THEN** the file holds the token's value
