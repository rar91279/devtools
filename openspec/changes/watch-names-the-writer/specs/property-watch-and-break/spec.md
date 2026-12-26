## ADDED Requirements

### Requirement: Log names the line that wrote
When the app code that set a watched property is on the stack, the Console line SHALL end with that frame below the values, "at <function> (<file>:<line>:<column>)", in the line of a pause before its hint. The writer is the first app frame behind Aurelia's setter of that property, and only when that setter raised the change itself. When it cannot be known (Aurelia 1, a getter, a write inside `batch`, a value set by a binding, also from a source property of the same name, an edit in the inspector), the line SHALL have no place.

#### Scenario: Write from app code [e2e]
- **WHEN** Log changes is on for `value` and `Counter.increment` sets it from 0 to 1, on the built fixture and on a Vite dev server
- **THEN** the Console shows "counter.value: 0 → 1", below it "at Counter.increment (counter.ts:<line>:<column>)", and the link opens the line `this.value++;` of `counter.ts`

#### Scenario: Getter [unit]
- **WHEN** a watched getter reports a change after its sources changed
- **THEN** the line has no place

#### Scenario: Aurelia 1 [e2e]
- **WHEN** a watched property changes on Aurelia 1
- **THEN** the line has no place

### Requirement: Place of the write opens the original
The place of a write SHALL be passed to the Console as an `Error` with a blank name and only that frame as its stack, because DevTools takes the frames of an error, and not a URL in a text, through source maps.

#### Scenario: Link in the Console [e2e]
- **WHEN** the user clicks the place of a logged change, on the built fixture or on a Vite dev server
- **THEN** Sources shows the line of the original file that wrote the value

### Requirement: Who is named in a bundle
In a bundle that holds Aurelia and the app in one file, the place SHALL never be Aurelia's observer code. A value that a template sets can name Aurelia's own function there in the Console, because the page cannot tell the two apart.

#### Scenario: Minified bundle [unit]
- **WHEN** the stack is `notify`, `setValue`, `set [as value]`, `increment`, all in one file
- **THEN** the place is `increment`

## MODIFIED Requirements

### Requirement: Watch log output
While `log` is on, each change notified by the observer SHALL produce exactly one `console.log` call in the page through the shared page-console helper (`console-references`), so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the `[Aurelia DevTools]` prefix style, `''`, old value, `'→'`, new value and the known place of the write, where `<name>` is the definition name. Values SHALL NOT be stringified.

#### Scenario: One message per change
- **WHEN** Watch is on for `value` of the Main Counter (value 0) and the user clicks its `+` button once
- **THEN** the page console receives exactly one `log` call whose arguments start with `'%c[Aurelia DevTools]%c counter.value:'`, `'color:#c8017f;font-weight:600'`, `''`, `0`, `'→'`, `1` and the place of the write, shown as `[Aurelia DevTools] counter.value: 0 → 1`

#### Scenario: Objects stay expandable
- **WHEN** a watched property changes from one object to another
- **THEN** the old and new value arguments are the object references themselves

#### Scenario: Watch off stops logging
- **WHEN** Watch is turned off and the property changes again
- **THEN** no further `[Aurelia DevTools] counter.value:` message is logged

### Requirement: Break on change
While `break` is on, a change notified by the observer SHALL log one line through the same helper, so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the prefix style, `''`, old value, `'→'`, new value, the known place of the write (see "Log names the line that wrote") and `'(paused by Aurelia DevTools, step out (Shift+F11) to see the write)'`, and then run a `debugger` statement inside the subscriber. When `log` is also on, only this one line SHALL be logged for the change.

#### Scenario: Page pauses on write
- **WHEN** Break is on for `counter.value`, `Debugger.enable` is active on the page target and the user clicks `+`
- **THEN** CDP reports `Debugger.paused` and the console has one `log` call whose arguments are `'%c[Aurelia DevTools]%c counter.value:'`, the prefix style, `''`, `0`, `'→'`, `1`, the place of the write and the step-out hint

#### Scenario: Both toggles log once
- **WHEN** Watch and Break are both on and the property changes once
- **THEN** exactly one `[Aurelia DevTools] counter.value:` line is logged before the pause

#### Scenario: Step out reaches the writer (manual)
- **WHEN** the page is paused by Break and the user presses Shift+F11 in Sources
- **THEN** the paused frame is the fixture code that assigned `value`
