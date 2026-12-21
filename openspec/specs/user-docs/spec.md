# user-docs Specification

## Purpose

How the user guide and the Antora site are structured and kept in sync with each other, the panel and the code.

## Requirements

### Requirement: Docs follow the panel
The Antora nav SHALL list one topic per page in this order: the 5-minute introduction, Install and open, the Aurelia panel tabs in the panel's tab order, the Elements pane, the Sources pane and Console references, Highlight, picker and reveal, Settings, Open in editor, Agent tools, Keyboard shortcuts, Aurelia 1 support, Troubleshooting and limitations. `docs/user-guide.md` SHALL have the same top-level sections in the same order, and its Contents list SHALL match them.

#### Scenario: Tab order [unit]
- **WHEN** the docs structure check reads the nav and the guide
- **THEN** both list the panel tabs in the order of the panel's tab list

#### Scenario: Guide mirrors the nav [unit]
- **WHEN** the docs structure check compares the nav titles with the guide's top-level headings
- **THEN** they are equal and in the same order

#### Scenario: No broken xref [unit]
- **WHEN** the docs structure check reads every `xref:` in the Antora pages
- **THEN** each names an existing page and, with a fragment, an anchor or section id on that page

### Requirement: Docs numbers match the build
Versions, minimum browser and tool versions, buffer sizes, list lengths and time limits named in the user guide, the Antora pages and the README SHALL match the code, `package.json` and `manifest.json` of the same commit.

#### Scenario: Version [manual]
- **WHEN** a reader compares the README's release line with `package.json`
- **THEN** they name the same version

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

### Requirement: No maintainer text in the user guide
`docs/user-guide.md` and the Antora pages SHALL hold only text for extension users. Release and maintainer checklists SHALL live under `docs/team/` (the manual release checks in `docs/team/release-checks.md`).

#### Scenario: Release checks moved [unit]
- **WHEN** the docs are read
- **THEN** `docs/user-guide.md` does not contain "for maintainers" and `docs/team/release-checks.md` contains "Manual checks, once per release"
