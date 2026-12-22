## ADDED Requirements

### Requirement: Find on a tab root stays in the panel
The Components, Services and Resources tabs SHALL stop the propagation of Ctrl/Cmd+F on their tab root element when they focus their find field, so the DevTools keyboard forwarder on `document` never forwards it to DevTools. A key they do not act on SHALL pass on unchanged.

#### Scenario: Find stays in the tab [unit]
- **GIVEN** a `document` keydown listener standing in for the DevTools forwarder
- **WHEN** Ctrl+F is pressed with focus inside the Services tab
- **THEN** Filter services has focus and the `document` listener sees no event

#### Scenario: Other keys reach DevTools [unit]
- **GIVEN** the same `document` listener
- **WHEN** Ctrl+G is pressed with focus inside the Resources tab
- **THEN** the `document` listener sees the event

#### Scenario: Find in real DevTools [e2e]
- **WHEN** the user presses Ctrl+F with focus inside the Components tab in real DevTools, also with `HEADED=1` and `SLOW=4`
- **THEN** Find component has focus and the DevTools Find bar stays closed
