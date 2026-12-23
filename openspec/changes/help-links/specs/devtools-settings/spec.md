## MODIFIED Requirements

### Requirement: About line links
In the unofficial fork line, "original by Aurelia Team" SHALL link to https://github.com/aurelia/devtools. The footer SHALL end with the links "User guide" (https://rar91279.github.io/devtools/), "Aurelia home page" (https://aurelia.io) and "Aurelia docs" (https://docs.aurelia.io). Every footer link SHALL open in a new tab (`target="_blank"`, `rel="noopener noreferrer"`); the footer SHALL hold no buttons and look the same in the panel and the Elements pane.

#### Scenario: Links [unit]
- **WHEN** the Settings page is open
- **THEN** the footer links "original by Aurelia Team" to https://github.com/aurelia/devtools, "User guide" to https://rar91279.github.io/devtools/, "Aurelia home page" to https://aurelia.io and "Aurelia docs" to https://docs.aurelia.io, each with `target="_blank"` and `rel="noopener noreferrer"`
