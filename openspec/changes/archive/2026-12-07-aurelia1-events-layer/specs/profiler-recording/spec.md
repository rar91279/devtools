## ADDED Requirements

### Requirement: Aurelia 1 event activities
On Aurelia 1 an activity started by a DOM event handled by an event binding SHALL be named after the event and handler, as on Aurelia 2; "Activity" stays the name of v1 activities without an event, navigation or activation.

#### Scenario: Click [unit]
- **WHEN** the profiler records on Aurelia 1 fakes and a v1 listener `click.trigger="increment()"` handles a click that starts an activity
- **THEN** the activity's trigger text is "click → increment()"
