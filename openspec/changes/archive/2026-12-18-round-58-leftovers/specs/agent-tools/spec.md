## MODIFIED Requirements

### Requirement: Component state tool
`aurelia_component_state` SHALL take a component id and return its bindables and properties as the inspector previews them, with values under keys matching the user's Hide values pattern (Settings; the default hide-secrets keys until DevTools sends the stored pattern) replaced by `[hidden]`. An empty pattern SHALL mask nothing.

#### Scenario: Masked property [unit]
- **WHEN** the component has a `password` property and an agent executes `aurelia_component_state` for it
- **THEN** the `password` value is `[hidden]` and the other values are shown

#### Scenario: User pattern [unit]
- **WHEN** the hook received the pattern `email` through `setHideKeys` and the component has `email` and `password` properties
- **THEN** the `email` value is `[hidden]` and the `password` value is shown

#### Scenario: Pattern from Settings [e2e]
- **WHEN** the user sets Hide values to `^label$` in Settings on the Aurelia 2 and the Aurelia 1 fixture and an agent executes `aurelia_component_state` for `counter`
- **THEN** the `label` value is `[hidden]`, and after the user empties the field it shows again

### Requirement: Timeline rows tool
`aurelia_timeline_rows` SHALL return the last `limit` Timeline rows (default 100, at most 500) with payload keys masked as above, and SHALL say when the Timeline is not recording.

#### Scenario: Not recording [unit]
- **WHEN** the Timeline is not recording and an agent executes `aurelia_timeline_rows`
- **THEN** the result has `recording: false` and a note to start it in the Aurelia panel

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and a row payload holds `token: "x"`
- **THEN** the row's payload holds `token: "x"`
