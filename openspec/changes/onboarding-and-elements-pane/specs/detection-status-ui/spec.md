## MODIFIED Requirements

### Requirement: Popup points to the panel
On a page with Aurelia 1 or 2, the extension popup SHALL read "Aurelia <n> detected on this page." and "Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. The Elements panel also has an Aurelia pane.". Every popup page SHALL declare `lang="en"` and `color-scheme` "light dark".

#### Scenario: Aurelia 2 page [e2e]
- **WHEN** the popup opens on the v2 fixture
- **THEN** it reads "Aurelia 2 detected on this page." and "Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. The Elements panel also has an Aurelia pane."

#### Scenario: Aurelia 1 page [e2e]
- **WHEN** the popup opens on the v1 fixture
- **THEN** it reads "Aurelia 1 detected on this page." and the same second sentence

## ADDED Requirements

### Requirement: Not-detected popup next steps
The "Aurelia not detected" popup SHALL list "Opened the page before installing the extension? Reload the page." and "Production build? Some builds remove what DevTools needs to find the app." under its heading.

#### Scenario: Missing popup [unit]
- **WHEN** `popups/missing.html` is read
- **THEN** it has the heading "Aurelia not detected" and both lines
