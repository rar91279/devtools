## ADDED Requirements

### Requirement: Watches are restored after a reload
When the page loads a new document on the same origin, each Log and Pause watch SHALL be set again, within 5 seconds, on the component with the same path of names (each step a name and its position among same-name siblings, as last read while a surface was shown) once that component exists and its property is observed. What is not found by then SHALL be dropped without a message. The record SHALL live only in memory while DevTools is open. Aurelia 1 and 2.

#### Scenario: Log and pause come back [unit]
- **GIVEN** `counter.value` logs and pauses
- **WHEN** a new document on the same origin reports a tree with `counter` at the same path
- **THEN** `setPropertyWatch` is called once with the new id, `value` and both switches on

#### Scenario: Tree read fails [unit]
- **WHEN** the page fails to read its component tree while a watch is set or its path is read again, and reads it again before the reload
- **THEN** the watch is kept and set again after the reload

#### Scenario: Component gone [unit]
- **WHEN** the new document has no component at that path for 5 seconds
- **THEN** the watch is dropped, nothing is announced and a later tree does not set it

#### Scenario: Removed before the reload [unit]
- **WHEN** the watched component was removed from the page and the page then reloads
- **THEN** its watch is not set again

#### Scenario: Turned off before the reload [unit]
- **WHEN** a watch was switched off, or stopped because a parent on its path was replaced, and the page then reloads
- **THEN** it is not set again

#### Scenario: Not observed at first [unit]
- **WHEN** the component is there but the page answers "value is not observed yet"
- **THEN** the watch is tried again until it is accepted or the 5 seconds end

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

### Requirement: Reload is no detach
While the panel looks for the selected component on the reloaded page, the "Stopped N watches on <name>: component was detached." message SHALL NOT be announced. When a watch is set again on the selected component, the inspector SHALL read that component again.

#### Scenario: Looking for the component [unit]
- **WHEN** the selected component has two watches and the page reloads
- **THEN** the badges hide while it is looked for and nothing about stopped watches is announced

#### Scenario: Badge after the restore [unit]
- **WHEN** the watch is set again after the selected component was read
- **THEN** the component is read once more, so its row shows the badge
