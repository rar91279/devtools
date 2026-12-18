## MODIFIED Requirements

### Requirement: Cause hint while not recording
While the Timeline does not record, the Recent updates section SHALL show once "Record the Timeline to see what caused each update." The recording state SHALL come from the same hook read as the recent updates (`getRecentUpdates` returns `{ updates, recording }`); reading it SHALL NOT call `configureTimeline`.

#### Scenario: Hint while not recording [unit]
- **WHEN** Recent updates are shown and the recent-updates read says `recording: false`
- **THEN** the section shows "Record the Timeline to see what caused each update." once

#### Scenario: One read per refresh [unit]
- **WHEN** the Recent updates section refreshes
- **THEN** the inspector makes one host call (`getRecentUpdates`) and no `configureTimeline` call

#### Scenario: Older hook [unit]
- **WHEN** `getRecentUpdates` returns a plain array (a hook from an older build)
- **THEN** the updates show and no hint shows
