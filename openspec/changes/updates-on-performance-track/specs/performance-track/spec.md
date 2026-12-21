## MODIFIED Requirements

### Requirement: No values in entries
Entry names, tooltips and properties SHALL carry only names, ids, paths, expressions and counts, never property values, event payloads, message payloads or store state, except Updates entries, which SHALL carry the value previews of binding writes (at most 60 characters each), with `[hidden]` for every write whose expression or target names a Hide values key.

#### Scenario: Publish payload is not exposed
- **WHEN** `counter:changed` is published with `{ value: 5 }`
- **THEN** no part of the emitted measure contains `5` as a payload value ([unit])

#### Scenario: Hidden write [unit]
- **WHEN** the Hide values pattern matches `password` and a binding to `password` writes `abc`
- **THEN** the Updates entry shows `[hidden]` for that write and does not contain `abc`

## ADDED Requirements

### Requirement: Updates track
While the Performance setting and Track updates are both on, the hook SHALL emit, once per outline frame, one zero-width entry per updated component on an `Updates` track of the Aurelia group: name `<component> ×N`, properties `component`, `id`, `cause` (while the Timeline records) and up to 10 of the frame's writes as `<expression> → <target>` with `old → new`, newest last. With either switch off there SHALL be no Updates entry. Aurelia 1 and 2.

#### Scenario: Counter write [unit]
- **WHEN** both switches are on and the counter's `count` goes from 1 to 2 in one frame
- **THEN** one Updates measure named `app ×1` (or the counter's component) has a property whose value is `1 → 2`

#### Scenario: Off without Track updates [unit]
- **WHEN** the Performance setting is on, Track updates is off and the counter is clicked
- **THEN** no Updates entry is emitted

#### Scenario: Cap [unit]
- **WHEN** one component has 15 writes in one frame
- **THEN** its entry lists the last 10 writes

#### Scenario: Updates in Chrome [e2e]
- **WHEN** on both fixtures both switches are on, a `PerformanceObserver` watches measures and the user clicks increment
- **THEN** a measure with `detail.devtools.track === 'Updates'` names the root component and carries the old and new count
