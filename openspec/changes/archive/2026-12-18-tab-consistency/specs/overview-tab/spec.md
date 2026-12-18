## ADDED Requirements

### Requirement: Overview status bar
The Overview tab SHALL have no toolbar row. Its status bar items SHALL be "N apps" for the selected frame and, when apps run in other frames, "N in iframes" ("N in other frames" while an iframe is selected); the status bar SHALL hold the Overview's Refresh button (the shared `refresh-button`, "Refresh apps").

#### Scenario: Refresh in the bar [unit]
- **WHEN** the Overview tab is active on a page with 2 top-frame apps
- **THEN** the status bar reads "2 apps" and holds a "Refresh apps" button, and the tab has no `.pane-toolbar`

#### Scenario: Iframe selected [unit]
- **WHEN** an iframe with 2 apps is selected and the top frame holds 3
- **THEN** the status bar reads "2 apps" and "3 in other frames"

### Requirement: Overview empty text
When the page has no started app, the Overview SHALL say "No Aurelia app has started yet. Apps appear here when they start."

#### Scenario: No app yet [unit]
- **WHEN** `getApps()` returns no app
- **THEN** that text is shown

## MODIFIED Requirements

### Requirement: Page status in the overview
After the app sections the Overview tab SHALL show a "This page" list of only the states that are active: the lifecycle error total when above zero, "Timeline is recording" (with a link to the Timeline), "Profiler is recording", and the apps in iframes (with the iframe labels). When none is active it SHALL show the single muted line "No errors, nothing recording." Each item SHALL carry its meaning in text; a coloured dot SHALL be decoration only.

#### Scenario: Quiet page [unit]
- **WHEN** no component has errors, neither tab records and the only frame is the top frame with 2 apps
- **THEN** "This page" shows only "No errors, nothing recording."

#### Scenario: Recording [unit]
- **WHEN** the Timeline tab's recording flag turns on while the Overview is shown
- **THEN** the list says "Timeline is recording" with a link that shows the Timeline tab, and no quiet line

#### Scenario: Iframe apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture's `frames.html` (no top-frame app, one same-origin iframe app)
- **THEN** the list names the iframe's app count and label
