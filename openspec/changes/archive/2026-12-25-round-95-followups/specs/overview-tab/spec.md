## MODIFIED Requirements

### Requirement: Overview status bar
The Overview tab SHALL have no toolbar row. Its status bar SHALL count only apps in other frames, "N in iframes" ("N in other frames" while an iframe is selected), and SHALL NOT count the apps in view. It SHALL hold the Overview's Refresh button (the shared `refresh-button`, "Refresh apps").

#### Scenario: Refresh in the bar [unit]
- **WHEN** the Overview tab is active on a page with 2 top-frame apps
- **THEN** the status bar has no text, holds a "Refresh apps" button, and the tab has no `.pane-toolbar`

#### Scenario: Iframe selected [unit]
- **WHEN** an iframe with 2 apps is selected and the top frame holds 3
- **THEN** the status bar reads "3 in other frames"
