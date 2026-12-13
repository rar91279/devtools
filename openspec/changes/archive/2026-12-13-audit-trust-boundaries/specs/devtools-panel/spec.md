## MODIFIED Requirements

### Requirement: Aurelia panel registration
The extension SHALL register a DevTools panel titled "Aurelia" whose page is `panel.html`, packaged in the build output. The manifest SHALL NOT list `panel.html`, `sidebar.html` or the devtools page in `web_accessible_resources`.

#### Scenario: Panel page loads with a debug host
- **WHEN** Playwright opens `chrome-extension://<id>/panel.html` without a DevTools window
- **THEN** the page renders the panel shell element without console errors
- **AND** the panel uses the same debug host as `sidebar.html`, so tests can set detection state through the view-model

#### Scenario: Panel is created from the devtools page
- **WHEN** the devtools page script runs with a mocked `chrome.devtools.panels.create`
- **THEN** it is called once with title "Aurelia" and page `panel.html`

#### Scenario: No web-accessible pages [unit]
- **WHEN** `manifest.json` is read
- **THEN** it has no `web_accessible_resources` key

#### Scenario: Surfaces load in real DevTools [e2e]
- **WHEN** the built extension is loaded and DevTools opens on each fixture
- **THEN** the Aurelia panel, the Elements sidebar pane and the Sources pane render
