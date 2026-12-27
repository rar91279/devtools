## MODIFIED Requirements

### Requirement: Event and time of a cause
For an event whose handler can be read the cause SHALL also hold `event`, "<event> → <handler>" cut to 60 characters, and the component of the handler; causes of Timeline rows and Profiler activities SHALL not. All updates of one cause SHALL carry the time of its first write. When the head line shows `event`, its title SHALL hold the label, which names the element. The component tree's update badge title SHALL end with " after <label>" when the last update has a cause.

#### Scenario: Handler of the event [unit]
- **WHEN** a click on `button.increment` runs `increment()` and a binding writes, on Aurelia 1 and 2
- **THEN** the cause of the update is `{ label: 'click button.increment', event: 'click → increment()' }`

#### Scenario: One time per cause [unit]
- **WHEN** two writes of one cause are 1 ms apart
- **THEN** both updates carry the time of the first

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
- **THEN** Profiler activities get the cause they get with Track updates off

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
