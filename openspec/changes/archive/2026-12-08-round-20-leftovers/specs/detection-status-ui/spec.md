## ADDED Requirements

### Requirement: Popup points to the panel
On a page with Aurelia 1 or 2, the extension popup SHALL read "Aurelia <n> detected on this page." and "Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane.".

#### Scenario: Aurelia 2 page [e2e]
- **WHEN** the popup opens on the v2 fixture
- **THEN** it reads "Aurelia 2 detected on this page." and "Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane."

#### Scenario: Aurelia 1 page [e2e]
- **WHEN** the popup opens on the v1 fixture
- **THEN** it reads "Aurelia 1 detected on this page." and the same second sentence
