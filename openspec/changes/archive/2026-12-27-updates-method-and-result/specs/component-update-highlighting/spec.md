## ADDED Requirements

### Requirement: Result of a write without a value
When Aurelia 2 writes an attribute interpolation, which passes no value, the hook SHALL keep what the target property or attribute holds right after the write as the value of the update. It SHALL read nothing else and run no getter of the app: a component's property SHALL be read only when it is a plain value or Aurelia's own observer stores it, and a web component only through its attributes. A failing read SHALL leave the value out.

#### Scenario: Attribute interpolation [unit]
- **WHEN** the binding of `title="Doubled: ${doubled}"` writes twice, for 2 and then for 4
- **THEN** the newest update has the value "Doubled: 4" and the previous value "Doubled: 2"

#### Scenario: No getter of the app [unit]
- **WHEN** the target is a component whose property is a getter, or a web component without such an attribute
- **THEN** the getter is not called and the update has no value

#### Scenario: Bindable of a child [unit]
- **WHEN** the binding of `label="Hi ${name}"` on `user-card` writes for "Ann"
- **THEN** the update has the target "user-card.label" and the value "Hi Ann"

### Requirement: Event and time of a cause
For an event whose handler can be read the cause SHALL also hold `event`, "<event> → <handler>" cut to 60 characters; causes of Timeline rows, Profiler activities, Store actions and Messaging entries SHALL not. All updates of one cause SHALL carry the time of its first write. When the head line shows `event`, its title SHALL hold the label, which names the element. The component tree's update badge title SHALL end with " after <label>" when the last update has a cause.

#### Scenario: Handler of the event [unit]
- **WHEN** a click on `button.increment` runs `increment()` and a binding writes, on Aurelia 1 and 2
- **THEN** the cause of the update is `{ label: 'click button.increment', event: 'click → increment()' }`

#### Scenario: One time per cause [unit]
- **WHEN** two writes of one cause are 1 ms apart
- **THEN** both updates carry the time of the first

### Requirement: Hidden names in a cut expression
An expression is cut to 120 characters. While Hide values has a pattern, the values of an update whose expression was cut SHALL be hidden for agents and on the Performance track, because the name of a hidden value can stand behind the cut.

#### Scenario: Name behind the cut [unit]
- **WHEN** the expression of an update names `password` after 120 characters
- **THEN** the agent and the Performance track get "[hidden]" for its values

## MODIFIED Requirements

### Requirement: Causes of recent updates
A binding write recorded while a cause is held SHALL keep that cause in the component's recent updates and in `update-counts` `last`. The inspector's Updates SHALL name the cause on the head line of its updates, `event` or else `label`: a link that shows the causing row in the Timeline in the Aurelia panel when the cause has a recorded row, otherwise and in the Elements and Sources panes plain text. Aurelia 1 and Aurelia 2.

#### Scenario: Write keeps its cause [unit]
- **WHEN** a binding of a component writes while the cause `{ rowId: 'tl-4', label: 'click button.save' }` is held
- **THEN** `getRecentUpdates` returns the entry with that cause, and the next `update-counts` `last` for the component carries it

#### Scenario: Link in the panel, text in the panes [unit]
- **WHEN** an entry with a cause is shown in the panel's Components tab and in the Elements pane
- **THEN** the head line shows "click button.save", in the panel as a link that calls `showTimelineRow('tl-4')`, and the Elements pane shows the same words without a link

#### Scenario: After a click in Chrome [e2e]
- **WHEN** Track updates is on, the Timeline records and the user clicks a button that changes a bound value, on both fixtures
- **THEN** the head line in Updates reads "click → <handler>", and in the panel its link selects the click row in the Timeline

### Requirement: Causes without a recording
While Track updates is on, events, messages and navigations SHALL be followed as causes whether or not the Timeline records. Without a recording no Timeline row SHALL be stored or sent for them. Exclude rules SHALL apply. With Track updates off and no recording nothing SHALL be followed.

#### Scenario: Without a recording [unit]
- **WHEN** Track updates is on, the Timeline does not record and a click handler changes a bound value, on Aurelia 1 and 2
- **THEN** the recent update names the click, the Timeline holds no new row and the inspector shows the words without a link

#### Scenario: Off means no work [unit]
- **WHEN** Track updates is turned off or DevTools closes, and the Timeline does not record
- **THEN** a handled event follows no cause

#### Scenario: Other tabs unchanged [unit]
- **WHEN** Track updates is on and a cause without a Timeline row is held
- **THEN** Profiler activities, Store actions and Messaging entries get the cause they get with Track updates off

#### Scenario: Excluded [unit]
- **WHEN** an exclude rule names the event, the message or the component of the handler
- **THEN** updates made in that handler get no cause from it

#### Scenario: Without a recording in Chrome [e2e]
- **WHEN** Track updates is on and the Timeline does not record, on both fixtures
- **THEN** the head line in Updates reads "click → <handler>" after a click, and no hint asks to record

#### Scenario: One read per refresh [unit]
- **WHEN** the Recent updates section refreshes
- **THEN** the inspector makes one host call (`getRecentUpdates`) and no `configureTimeline` call

#### Scenario: Older hook [unit]
- **WHEN** `getRecentUpdates` returns a plain array (a hook from an older build)
- **THEN** the updates show

### Requirement: Values of recent updates
Each recent update SHALL hold the value its binding wrote and the value the same binding wrote before, absent for its first write since tracking started. Values SHALL be held without copying objects: a primitive as it is (strings cut to 200 characters), an object or function through a weak reference. A write that passes no value SHALL hold none (`let`), or what "Result of a write without a value" says (an Aurelia 2 attribute interpolation). On Aurelia 1 and Aurelia 2.

#### Scenario: Previous value of the same binding [unit]
- **WHEN** the `${count}` binding writes 3 and then 4 while enabled
- **THEN** the newest entry has `value: '4'` and `previous: '3'`, and the older entry has `value: '3'` and no `previous`

### Requirement: Values in Recent updates
The inspector's Recent updates SHALL read "<expression> → <target>: <value>", or "<expression> → <target>" for an entry without a value, in the panel, the Elements pane and the Sources pane. The value written before SHALL be in the title as "Before: <previous>". When the expression is template text around a value, the row SHALL read "<target>: <value>" with the template text in the title. Values SHALL NOT be masked, like other values the inspector shows.

#### Scenario: Row words [unit]
- **WHEN** the entries `{ target: 'text', expression: 'count', value: '4', previous: '3' }` and `{ target: 'text', expression: 'label', value: '"Hi"' }` are shown
- **THEN** the rows read "count → text: 4" with "Before: 3" in the title, and "label → text: "Hi""

#### Scenario: Values in Chrome [e2e]
- **WHEN** Track updates is on and the user clicks counter + twice on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the counter's newest Recent updates row shows the new count, and the old one in its title

#### Scenario: Text around a value [unit]
- **WHEN** the update wrote `title="Doubled: ${doubled}"` of a `span` and the result is "Doubled: 2"
- **THEN** the row reads `span.title: "Doubled: 2"` and its title holds the template text

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression, value?, previous? }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update is `value → text` writing 4 after 3
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value', value: '4', previous: '3' }`
