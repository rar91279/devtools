## ADDED Requirements

### Requirement: Dispatch stacks
While origin capture is on, each recorded Store action SHALL carry `stack` (the caller's stack, hook frames removed, at most 20 lines). Actions sent by the Store tab's Dispatch SHALL carry `origin: 'store-tab'` instead. While off, no stack SHALL be taken.

#### Scenario: Stack on [unit]
- **WHEN** origin capture is on and app code dispatches `increment`
- **THEN** the record's `stack` contains the app code's frame and no hook frame

#### Scenario: Off [unit]
- **WHEN** origin capture is off
- **THEN** records have no `stack` and no `Error` is created
