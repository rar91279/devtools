## MODIFIED Requirements

### Requirement: Dispatch stacks
While origin capture is on, each recorded Store action SHALL carry `stack` (the caller's stack, hook frames removed, at most 20 lines). Actions sent by the Store tab's Dispatch SHALL carry `origin: 'store-tab'` instead of a stack, also while capture is off. While off, or while the Store log is paused, no stack SHALL be taken. For `aurelia-store`, which queues actions, the stack SHALL be taken when the action is queued and paired with the record through the action's parameters.

#### Scenario: Stack on [unit]
- **WHEN** origin capture is on and app code dispatches `increment`
- **THEN** the record's `stack` contains the app code's frame and no hook frame

#### Scenario: Off [unit]
- **WHEN** origin capture is off
- **THEN** records have no `stack` and no `Error` is created

#### Scenario: Paused log [unit]
- **WHEN** origin capture is on, the Store log is paused and app code dispatches, on Aurelia 1 and 2
- **THEN** no `Error` is created
