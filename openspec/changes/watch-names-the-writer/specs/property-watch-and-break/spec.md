## ADDED Requirements

### Requirement: Log names the line that wrote
When app code is on the stack of a watched change, the Console line SHALL end with "at <function> <file>:<line>", the place as a link, also in the line of a pause. When the writer cannot be known (Aurelia 1, a getter, an edit in the inspector), the line SHALL be as without it, and nothing SHALL be guessed.

#### Scenario: Write from app code [e2e]
- **WHEN** Log changes is on for `value` and `App.increment` sets it from 0 to 1
- **THEN** the Console shows "counter.value: 0 → 1 at App.increment" and a link that opens the line that wrote it

#### Scenario: Getter [unit]
- **WHEN** a watched getter reports a change after its sources changed
- **THEN** the line has no place

#### Scenario: Aurelia 1 [unit]
- **WHEN** a watched property changes on Aurelia 1
- **THEN** the line has no place

## MODIFIED Requirements

### Requirement: Watch log output
While `log` is on, each change notified by the observer SHALL produce exactly one `console.log` call in the page through the shared page-console helper (`console-references`), so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the `[Aurelia DevTools]` prefix style, `''`, old value, `'→'`, new value and the known place of the write, where `<name>` is the component's definition name. The Console shows `[Aurelia DevTools] <name>.<prop>: <old> → <new>`. Values SHALL NOT be stringified.

#### Scenario: One message per change
- **WHEN** Watch is on for `value` of the Main Counter (value 0) and the user clicks its `+` button once
- **THEN** the page console receives exactly one `log` call whose arguments start with `'%c[Aurelia DevTools]%c counter.value:'`, `'color:#c8017f;font-weight:600'`, `''`, `0`, `'→'`, `1`, shown as `[Aurelia DevTools] counter.value: 0 → 1`

#### Scenario: Objects stay expandable
- **WHEN** a watched property changes from one object to another
- **THEN** the old and new value arguments are the object references themselves

#### Scenario: Watch off stops logging
- **WHEN** Watch is turned off and the property changes again
- **THEN** no further `[Aurelia DevTools] counter.value:` message is logged
