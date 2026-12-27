## MODIFIED Requirements

### Requirement: Open a saved profile without an app
In the Aurelia panel, the notices "No Aurelia app on this page yet" and "No Aurelia app detected" SHALL offer a text button "Load…" (title "Open a profile saved with the Profiler's Save") that opens a file with the same checks and messages as the Profiler's Load. The Elements pane SHALL NOT show it.

#### Scenario: Button in the panel only [unit]
- **WHEN** the panel and the Elements pane show the `not-found` notice
- **THEN** only the panel's notice has "Load…"

#### Scenario: Invalid file [unit]
- **WHEN** the user picks a file that is not a saved profile
- **THEN** Load's error text is shown under the button as an alert and the notice stays

### Requirement: Empty sections close with none
A collapsible detail section with nothing to show SHALL render only its closed header with "none" (or "off" for a switched-off recorder) in the count slot and no body, as the inspector's Dependency injection section does; a reason, when one is needed, SHALL be in the header's title. A section with items SHALL show their count in the slot. The inspector's Updates section keeps its body, which offers Turn on or says how updates arrive. Services > Used by is one line instead.

#### Scenario: Service nobody injects [unit]
- **WHEN** a registration no component injects is selected in Services
- **THEN** one line replaces the section, as "Used by" says

#### Scenario: Idle page [unit]
- **WHEN** the Overview has no error and nothing records
- **THEN** no "This page" section and no "No router, no store" text is rendered

#### Scenario: Payload with only its type [unit]
- **WHEN** a Store action whose payload is `{ type: 'increment' }` and whose row label is "increment" is selected
- **THEN** no Payload section is shown
