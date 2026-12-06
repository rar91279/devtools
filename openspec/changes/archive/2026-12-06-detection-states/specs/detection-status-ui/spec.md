## ADDED Requirements

### Requirement: Detecting notice after every navigation
Each time the detection state goes back to `checking` (for example after the inspected tab navigates), the surfaces SHALL restart the 300 ms delay and then show "Looking for Aurelia…" while the state is still `checking`.

#### Scenario: Second navigation [unit]
- **GIVEN** the state was `detected`
- **WHEN** a detection snapshot with state `checking` arrives and 300 ms pass
- **THEN** the notice "Looking for Aurelia…" is shown, and it was not shown at 299 ms

### Requirement: Not found after navigation
After every navigation of the inspected tab, the devtools page SHALL run its detection check once the page is `complete` plus 1 s (polling `readyState` every 250 ms for at most 10 s) and SHALL set the state to `not-found` when no Aurelia app is found. A newer navigation SHALL cancel a pending check. An app that starts later SHALL still be detected.

#### Scenario: Navigate to a page without Aurelia [e2e]
- **WHEN** the inspected tab of the v2 fixture navigates to a static page without Aurelia
- **THEN** the Elements pane, and the Aurelia panel once it is shown, show "No Aurelia app on this page yet" within 5 s and never stay blank

#### Scenario: Navigate back [e2e]
- **WHEN** the tab then navigates back to the v2 fixture
- **THEN** the panel shows the Components tab with the fixture tree
