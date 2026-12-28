## MODIFIED Requirements

### Requirement: Open a saved profile without an app
In the Aurelia panel, the notices "No Aurelia app on this page yet" and "No Aurelia app detected" SHALL offer a text button "Load…" (title "Open a profile saved with the Profiler's Save") that opens a file with the same checks and messages as the Profiler's Load. The Elements pane SHALL NOT show it.

#### Scenario: Button in the panel only [unit]
- **WHEN** the panel and the Elements pane show the `not-found` notice
- **THEN** only the panel's notice has "Load…"

#### Scenario: Invalid file [unit]
- **WHEN** the user picks a file that is not a saved profile
- **THEN** Load's error text is shown under the button as an alert and the notice stays

### Requirement: Profiler for a file only
With a valid file and no app detected, the panel SHALL show only the Profiler tab with the file's loaded line and a toolbar of Load…, Compare… and "Close profile" (title "Close the profile and go back"); Record, Reload and record, Save and Clear SHALL NOT be rendered.

#### Scenario: File shown [unit]
- **WHEN** the user opens a valid profile from the notice
- **THEN** the tab bar lists only "Profiler", the loaded line starts with "Loaded from" and there is no Record, Save or Clear button

#### Scenario: In Chrome [e2e]
- **WHEN** the panel is open on a page without Aurelia and the user opens a saved profile from `e2e/fixtures/`
- **THEN** the Profiler lists the file's activities

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then "More actions" with Save, Load… and Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record, also in i18n), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and record and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`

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

### Requirement: Actions shown in pairs and on hover
Open actions on rows follow "Row actions show on hover or focus". Where a panel row or detail opens a class in Sources it SHALL also offer Editor; without a class both SHALL be disabled with the reason in their title. Jumps to a component SHALL read "Select in Components", stand first and have the title "Select <name> in Components (Alt+C)". Save SHALL be hidden while there is nothing to save.

#### Scenario: Timeline without rows [unit]
- **WHEN** the Timeline has no rows and no file is loaded
- **THEN** the menu "More actions" has Load… and no Save

#### Scenario: Validation jump label [unit]
- **WHEN** a validation result owned by `counter` is selected
- **THEN** its button reads "Select in Components" and its title contains "counter"
