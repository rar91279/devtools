## MODIFIED Requirements

### Requirement: Updates track
While the Performance setting and Track updates are both on, the hook SHALL emit, once per outline frame, one zero-width entry per updated component on an `Updates` track of the Aurelia group, with the component, its id, the cause of its last write when one is known, whether or not the Timeline records, and up to 10 of the frame's writes with their old and new values. With either switch off there SHALL be no Updates entry. Aurelia 1 and 2.

#### Scenario: Entry format [unit]
- **WHEN** a component updates in a frame
- **THEN** its entry's name and tooltip are `<component> ×N`, its properties are `component`, `id`, `cause` (when present), then the writes, newest last, as `<n>. <expression> in <target>` with `old → new`, or the new value alone for a binding's first write

#### Scenario: Counter write [unit]
- **WHEN** both switches are on and the counter's `count` goes from 1 to 2 in one frame
- **THEN** one Updates measure named `counter ×1` has the property `1. count in <target>` with the value `1 → 2`

#### Scenario: Off without Track updates [unit]
- **WHEN** the Performance setting is on, Track updates is off and the counter is clicked
- **THEN** no Updates entry is emitted

#### Scenario: Cap [unit]
- **WHEN** one component has 15 writes in one frame
- **THEN** its entry is named `<component> ×15` and lists the last 10 writes, numbered 1 to 10

#### Scenario: Updates in Chrome [e2e]
- **WHEN** on both fixtures both switches are on, a `PerformanceObserver` watches measures and the user clicks increment twice (a binding's first write after Track updates starts has no old value)
- **THEN** a measure with `detail.devtools.track === 'Updates'` names the counter and carries the old and new count
