## MODIFIED Requirements

### Requirement: Load announcement on the selected tab
When a snapshot load completes (first load, refresh or store switch) while the Store tab is the selected tab, the shell live region SHALL announce "N actions", where N is the number of log rows after row 0. A load made while another tab is selected, including the refresh when the panel is shown again, SHALL NOT announce. A Store tab that mounts while another tab or the Settings page is shown SHALL count as not selected from its first load.

#### Scenario: Store switch announced [unit]
- **WHEN** the user switches to a store with three actions while the Store tab is selected
- **THEN** the live region announces "3 actions"

#### Scenario: Panel shown on another tab [unit]
- **WHEN** the Store tab is mounted, Components is selected, and the panel is hidden and shown again
- **THEN** the Store tab reads one snapshot and the live region gets no "N actions"

#### Scenario: Mounted behind another tab or Settings [unit]
- **WHEN** the Store tab mounts while Components is selected, or while the Settings page is open, and "Aurelia performance track on" was just announced
- **THEN** its first snapshot load announces nothing and the live region still says "Aurelia performance track on"

#### Scenario: Other announcement kept [e2e]
- **WHEN** on the v2 fixture the user visits Store, selects Components, presses Alt+U, then hides and shows the panel
- **THEN** the live region still says "Track updates on" and no "N actions" was announced
