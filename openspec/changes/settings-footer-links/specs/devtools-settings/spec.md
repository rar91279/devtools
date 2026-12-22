## MODIFIED Requirements

### Requirement: About line in the settings
The Settings page SHALL end with a muted `.settings-about` footer showing "Aurelia DevTools <version>" from the manifest `version_name` when present, else `version` (read by the debug host, empty when the extension context is gone), the line "Unofficial fork - original by Aurelia Team" and, once Aurelia is detected, "Aurelia <n> on this page". It SHALL end with the links of "About line links".

#### Scenario: Versions shown [unit]
- **WHEN** the manifest version is 2.0.0, Aurelia 2 is detected and the page is open
- **THEN** its last element reads "Aurelia DevTools 2.0.0", "Unofficial fork - original by Aurelia Team" and "Aurelia 2 on this page" and links "User guide"

#### Scenario: Nothing detected [unit]
- **WHEN** no Aurelia version is detected
- **THEN** the footer shows "Aurelia DevTools 2.0.0", the unofficial fork line and the links, and no "on this page" line

## ADDED Requirements

### Requirement: About line links
In the unofficial fork line, "original by Aurelia Team" SHALL link to https://github.com/aurelia/devtools. The footer SHALL end with the links "User guide" (the user guide), "Aurelia home page" (https://aurelia.io) and "Aurelia docs" (https://docs.aurelia.io). Every footer link SHALL open in a new tab (`target="_blank"`, `rel="noopener noreferrer"`); the footer SHALL hold no buttons and look the same in the panel and the Elements pane.

#### Scenario: Links [unit]
- **WHEN** the Settings page is open
- **THEN** the footer links "original by Aurelia Team" to https://github.com/aurelia/devtools, "Aurelia home page" to https://aurelia.io and "Aurelia docs" to https://docs.aurelia.io, each with `target="_blank"` and `rel="noopener noreferrer"`
