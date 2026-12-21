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
