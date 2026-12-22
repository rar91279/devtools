## ADDED Requirements

### Requirement: Shortcuts act before the DevTools forwarder
The Timeline, Profiler, Memory, Router and Messaging tabs, the inspector and the property list SHALL listen for their keyboard shortcuts on `window` in the capture phase and SHALL stop the propagation of a key they act on, so the DevTools keyboard forwarder on `document` never forwards it to DevTools. A key they do not act on SHALL pass on unchanged.

#### Scenario: Handled shortcut stays in the panel [unit]
- **GIVEN** a `document` keydown listener standing in for the DevTools forwarder
- **WHEN** Ctrl+E is pressed with the Profiler tab shown
- **THEN** the Profiler starts recording and the `document` listener sees no event

#### Scenario: Unhandled key reaches DevTools [unit]
- **GIVEN** the same `document` listener
- **WHEN** Ctrl+G is pressed with the Timeline tab shown
- **THEN** the `document` listener sees the event

#### Scenario: Find in real DevTools [e2e]
- **WHEN** the user presses Ctrl+F on the Timeline tab in real DevTools, also with `SLOW=4`
- **THEN** the Timeline filter field has focus and the DevTools Find bar stays closed
