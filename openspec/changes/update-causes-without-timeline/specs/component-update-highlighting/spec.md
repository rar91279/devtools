## MODIFIED Requirements

### Requirement: Causes of recent updates
A binding write recorded while a cause is held SHALL keep that cause in the component's recent updates and in `update-counts` `last`. The inspector's Recent updates SHALL show " after <label>" on such an entry: a link that shows the causing row in the Timeline in the Aurelia panel when the cause has a recorded row, otherwise and in the Elements and Sources panes plain text. The component tree's update badge title SHALL name the cause of the last update. Aurelia 1 and Aurelia 2.

#### Scenario: Write keeps its cause [unit]
- **WHEN** a binding of a component writes while the cause `{ rowId: 'tl-4', label: 'click button.save' }` is held
- **THEN** `getRecentUpdates` returns the entry with that cause, and the next `update-counts` `last` for the component carries it

#### Scenario: Link in the panel, text in the panes [unit]
- **WHEN** an entry with a cause is shown in the panel's Components tab and in the Elements pane
- **THEN** the panel shows "after click button.save" as a link that calls `showTimelineRow('tl-4')`, and the Elements pane shows the same words without a link

#### Scenario: After a click in Chrome [e2e]
- **WHEN** Track updates is on, the Timeline records and the user clicks a button that changes a bound value, on both fixtures
- **THEN** the component's Recent updates read "after click …", and in the panel the link selects the click row in the Timeline

## ADDED Requirements

### Requirement: Causes without a recording
While Track updates is on, events, messages and navigations SHALL be followed as causes whether or not the Timeline records. Without a recording no Timeline row SHALL be stored or sent for them. Exclude rules SHALL apply. With Track updates off and no recording nothing SHALL be followed.

#### Scenario: Without a recording [unit]
- **WHEN** Track updates is on, the Timeline does not record and a click handler changes a bound value, on Aurelia 1 and 2
- **THEN** the recent update says "after click …", the Timeline holds no new row and the inspector shows the words without a link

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
- **THEN** Recent updates read "after click …" after a click, and no hint asks to record

#### Scenario: One read per refresh [unit]
- **WHEN** the Recent updates section refreshes
- **THEN** the inspector makes one host call (`getRecentUpdates`) and no `configureTimeline` call

#### Scenario: Older hook [unit]
- **WHEN** `getRecentUpdates` returns a plain array (a hook from an older build)
- **THEN** the updates show

## REMOVED Requirements

### Requirement: Cause hint while not recording
**Reason**: Causes show without recording, so the hint would be wrong.
**Migration**: None. The one read per refresh is kept in "Causes without a recording".
