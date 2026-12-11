## MODIFIED Requirements

### Requirement: Loading state
On first load the tab SHALL show "Loading store…" only if the snapshot takes longer than 300 ms. During refresh, store switch or jump it SHALL keep the old content dimmed with a progress bar, mark the tab panel `aria-busy="true"` and disable Jump to state until the call returns. A completed load SHALL be announced as "Load announcement on the selected tab" says.

#### Scenario: Slow first load
- **WHEN** the snapshot takes 500 ms
- **THEN** "Loading store…" appears after 300 ms and disappears when the snapshot arrives

#### Scenario: Load announcement
- **WHEN** a snapshot with `@init` and two actions arrives while the Store tab is selected
- **THEN** the live region announces "2 actions"

#### Scenario: Jump in flight
- **WHEN** a jump has been requested and has not returned
- **THEN** "Jump to state" is disabled and the tab panel has `aria-busy="true"`

## ADDED Requirements

### Requirement: Load announcement on the selected tab
When a snapshot load completes (first load, refresh or store switch) while the Store tab is the selected tab, the shell live region SHALL announce "N actions", where N is the number of log rows after row 0. A load made while another tab is selected, including the refresh when the panel is shown again, SHALL NOT announce.

#### Scenario: Store switch announced [unit]
- **WHEN** the user switches to a store with three actions while the Store tab is selected
- **THEN** the live region announces "3 actions"

#### Scenario: Panel shown on another tab [unit]
- **WHEN** the Store tab is mounted, Components is selected, and the panel is hidden and shown again
- **THEN** the Store tab reads one snapshot and the live region gets no "N actions"

#### Scenario: Other announcement kept [e2e]
- **WHEN** on the v2 fixture the user visits Store, selects Components, presses Alt+U, then hides and shows the panel
- **THEN** the live region still says "Track updates on" and no "N actions" was announced
