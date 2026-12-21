## ADDED Requirements

### Requirement: 5-minute introduction
The Antora site SHALL have a "5-minute introduction" page first in its nav, and `docs/user-guide.md` SHALL have the same section first after its Contents list. It SHALL take a new user through six steps: install, open the Aurelia panel, pick a component, edit a value, see why it updated, and record the Timeline, using only labels and keys the extension shows, and end with links to the Components, Timeline and Profiler pages.

#### Scenario: First in the nav [unit]
- **WHEN** the docs structure check reads `nav.adoc` and the guide
- **THEN** the first nav entry is the 5-minute introduction and the guide's first section after Contents is "5-minute introduction"

#### Scenario: Words exist in the UI [manual]
- **WHEN** a reader follows the six steps on an Aurelia 2 page
- **THEN** every label, key and section name the page names is on screen

### Requirement: README points to the introduction
`README.md` SHALL link the 5-minute introduction near its top, list the panel tabs in panel order without describing each, and name the version that `package.json` holds.

#### Scenario: Link and version [unit]
- **WHEN** the docs structure check reads `README.md` and `package.json`
- **THEN** README links `#5-minute-introduction` and its release line names the `package.json` version
