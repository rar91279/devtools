## ADDED Requirements

### Requirement: Activity Caused by
The activity view SHALL show, above the waterfall, "Caused by <label>" (with " ← <parent>" when the cause has a parent) as a link that shows the causing row in the Timeline; a loaded profile file SHALL show it as text. With no cause the line SHALL be absent.

#### Scenario: Link to the Timeline [unit]
- **WHEN** an activity with cause `{ rowId: 'tl-4', label: 'click button.save' }` is selected
- **THEN** the line reads "Caused by click button.save" and activating it calls `showTimelineRow('tl-4', <time origin + activity start>)`

#### Scenario: Activity cause in Chrome [e2e]
- **WHEN** the Timeline and the Profiler record on the v2 and v1 fixtures and the user clicks the counter's increment button
- **THEN** the activity detail shows "Caused by click" with the button and the link shows that Timeline row
