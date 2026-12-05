## ADDED Requirements

### Requirement: Publish stacks
While origin capture is on, each recorded message SHALL carry `stack` (the publisher's stack, hook frames removed, at most 20 lines). Messages sent by the Messaging tab's Publish SHALL carry `origin: 'messaging-tab'` instead. While off, no stack SHALL be taken.

#### Scenario: Stack on [unit]
- **WHEN** origin capture is on and the fixture counter publishes `counter:changed`
- **THEN** the log entry's `stack` contains the `counter.ts` frame
