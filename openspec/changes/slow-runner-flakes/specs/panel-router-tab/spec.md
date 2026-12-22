## ADDED Requirements

### Requirement: Router shortcuts stay in the panel
The Router tab's window shortcut listener SHALL run in the capture phase and SHALL stop a key it acts on (Ctrl/Cmd+F, Alt+O, Alt+C) from reaching the DevTools keyboard forwarder on `document`, which would otherwise open the DevTools Find bar and take focus from "Find route". Keys it does not act on SHALL pass on unchanged.

#### Scenario: Forwarder sees only keys the tab leaves alone [unit]
- **WHEN** a `document` keydown listener stands in for the DevTools forwarder and Ctrl+F, Alt+C and Ctrl+G are pressed in the visible Router tab
- **THEN** "Find route" has focus and the forwarder sees only Ctrl+G

### Requirement: Routes read again once the new app started
The Router tab's read right after the inspected tab moves to another app can come before that app has started and answer "no router". The Router tab SHALL read its routes again whenever the panel reads the app list and an app has a router, and SHALL drop the answer of an older read when a newer read was started.

#### Scenario: Read again once the app list has a router [unit]
- **WHEN** the panel reads the app list once without a router and once with an app that has a router
- **THEN** the Router tab reads its routes once, after the second read

#### Scenario: Older answer dropped [unit]
- **WHEN** a routes read answers "no router" after a newer read has answered with routes
- **THEN** the Router tab keeps the newer routes and its selection
