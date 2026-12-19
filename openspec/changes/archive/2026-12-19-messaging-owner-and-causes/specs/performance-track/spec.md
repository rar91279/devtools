## ADDED Requirements

### Requirement: Components entry cause
While the Timeline holds a cause, a Components track entry SHALL carry a `cause` property with the cause label, in addition to component, hook, id and parent; otherwise it SHALL carry none.

#### Scenario: Navigation cause [unit]
- **WHEN** the Timeline records and a recorded router link click activates `about-page` with the performance track on
- **THEN** the `about-page activate` entry's properties include `cause` with the click label
