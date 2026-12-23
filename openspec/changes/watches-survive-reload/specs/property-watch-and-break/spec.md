## ADDED Requirements

### Requirement: Watches are restored after a reload
When the inspected page loads a new document on the same origin, each Log and Pause watch SHALL be set again on the component with the same path of names (each step a name and its position among same-name siblings) and the same property path, as soon as that component exists and its property is observed, within 5 seconds. What is not found by then SHALL be dropped without a message. The record SHALL live only in memory while DevTools is open. Aurelia 1 and Aurelia 2.

#### Scenario: Log and pause come back [unit]
- **GIVEN** `counter.value` logs and pauses
- **WHEN** a new document on the same origin reports a tree with `counter` at the same path
- **THEN** `setPropertyWatch` is called once with the new id, `value` and both switches on

#### Scenario: Component gone [unit]
- **WHEN** the new document has no component at that path for 5 seconds
- **THEN** the watch is dropped, nothing is announced and a later tree does not set it

#### Scenario: Removed before the reload [unit]
- **WHEN** the watched component was removed from the page and the page then reloads
- **THEN** its watch is not set again

#### Scenario: Reload in Chrome [e2e]
- **WHEN** `counter.value` logs changes on either fixture, the page reloads and the value changes
- **THEN** the console has the change line and the row says "logs changes"

### Requirement: A restored pause never surprises
A restored Pause watch SHALL show "pauses on change" on its row and count in the section's "N watched". Watches SHALL NOT be restored after a navigation to another origin, nor after DevTools was closed and opened again.

#### Scenario: Other origin [unit]
- **WHEN** the page navigates to another origin and back
- **THEN** no watch is set

#### Scenario: DevTools reopened [e2e]
- **WHEN** a Pause watch is on, DevTools closes, opens again and the page reloads
- **THEN** the page does not pause and the row shows no watch
