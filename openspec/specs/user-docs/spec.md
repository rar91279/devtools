# user-docs Specification

## Purpose

How the Antora site, the only full user guide, and the short `docs/user-guide.md` are structured and kept in step with the panel and the code.

## Requirements

### Requirement: Docs follow the panel
The Antora nav SHALL list one topic per page in this order: the 5-minute introduction, Install and open, the Aurelia panel tabs in the panel's tab order, the Elements pane, the Sources pane and Console references, Highlight, picker and reveal, Settings, Open in editor, Agent tools, Keyboard shortcuts, Aurelia 1 support, Troubleshooting and limitations.

#### Scenario: Tab order [unit]
- **WHEN** the docs structure check reads the nav
- **THEN** it lists the panel tabs in the order of the panel's tab list

#### Scenario: Guide mirrors the nav [unit]
- **WHEN** the docs structure check compares the links in `docs/user-guide.md` with the nav
- **THEN** each nav page is linked on https://rar91279.github.io/devtools/, in the nav's order

#### Scenario: No broken xref [unit]
- **WHEN** the docs structure check reads every `xref:` in the Antora pages
- **THEN** each names an existing page and, with a fragment, an anchor or section id on that page

### Requirement: Docs numbers match the build
Versions, minimum browser and tool versions, limits, list lengths and time limits named in the user guide, the Antora pages and the README SHALL match the code, `package.json` and `manifest.json` of the same commit.

#### Scenario: Version [manual]
- **WHEN** a reader compares the README's release line with `package.json`
- **THEN** they name the same version

### Requirement: 5-minute introduction
The Antora site SHALL have a "5-minute introduction" page first in its nav, and `docs/user-guide.md` SHALL have the same section near its top. It SHALL take a new user through six steps: install, open the Aurelia panel, pick a component, edit a value, see why it updated, and record the Timeline, using only labels and keys the extension shows, and end with links to the Components, Timeline and Profiler pages.

#### Scenario: First in the nav [unit]
- **WHEN** the docs structure check reads `nav.adoc` and the guide
- **THEN** the first nav entry is the 5-minute introduction and the guide has the section "5-minute introduction" before "Install and open"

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

### Requirement: First minute on the start page
The Antora start page SHALL name the three surfaces (Aurelia panel, Elements pane, Sources pane) and give a four-step "First minute" list; the panel reference (header, status bar, toolbars, keys, command palette) SHALL live on the "Panel basics" page.

#### Scenario: Start page [unit]
- **WHEN** `index.adoc` is read
- **THEN** it has a "First minute" list, links `panel-basics.adoc` and `sources-pane.adoc`, and no "status bar" paragraph

### Requirement: Plugin API shapes and lifetime
The Plugin API docs SHALL give the registration and content shapes as TypeScript interfaces, say that registering an id again replaces that plugin, and say that the registration code is safe to ship because without the extension nothing listens to the event.

#### Scenario: Plugins page [unit]
- **WHEN** `plugins.adoc` is read
- **THEN** it has a `[source,ts]` block with `interface`, the replace sentence and the ship sentence, and no "plugin badge"

### Requirement: Fixture instructions outside the user docs
Instructions for the test fixtures SHALL live in `e2e/fixtures/README.md`, not in `docs/user-guide.md` or the Antora pages.

#### Scenario: No fixture how-to [unit]
- **WHEN** the user docs are read
- **THEN** they do not contain "Turn on plugins" or "Try it on the fixture"

### Requirement: Chrome update troubleshooting note
The Antora troubleshooting page SHALL have the entry "It broke after a Chrome update.": a DevTools bug in Chrome can look like an extension bug (Chrome 140-142, Discourse 6542); turn the extension off to check whether the problem stays, update Chrome, reload the extension in `chrome://extensions`, and report the problem with the Chrome version.

#### Scenario: Note present [unit]
- **WHEN** `docs/antora/modules/ROOT/pages/troubleshooting.adoc` is read
- **THEN** it contains "It broke after a Chrome update."

### Requirement: Dotted underline guide wording
The Components page SHALL explain dotted names under "Names with a dotted underline": Not observed and Not read mean the view does not follow; Dirty-checked means the view follows by polling, which costs time. It SHALL give the Aurelia 1 advice without `@watch`, and say that getters, functions, DOM nodes, class instances and injected services are not marked.

#### Scenario: Guide text [unit]
- **WHEN** `components.adoc` is read
- **THEN** it has the heading "Names with a dotted underline", says "follows by polling" for Dirty-checked, and names `BindingEngine.propertyObserver` for Aurelia 1

### Requirement: Agent set-up flags
The Agent tools page SHALL give one ready MCP config block for the way that the real-client test uses, the steps before the first question, and one check that it works. Where a step belongs to Chrome and another to chrome-devtools-mcp, they SHALL stand apart, with every flag in the part it belongs to. It SHALL say how to turn off the client's usage statistics.

#### Scenario: Guide text [unit]
- **WHEN** the set-up section is read
- **THEN** it holds exactly one JSON block, that block parses, its flags are those of the real-client test, and `--user-data-dir` appears only in the Chrome part

### Requirement: Detection troubleshooting
Troubleshooting SHALL say what detection needs (Aurelia 2: the `$au` property on the host; Aurelia 1: an `aurelia-app` host or `window.aurelia`) and what to check when a production build is not found: an opt-out flag left on, or a custom bootstrap without a host. The notice text SHALL stay as it is.

#### Scenario: Guide text [unit]
- **WHEN** Troubleshooting is read
- **THEN** it names `$au` and `aurelia-app` under the production build entry

### Requirement: Relationship and rights note
The README, the user guide and the Antora start page SHALL say near their top that the project is not made by the Aurelia team, has no relationship with the Aurelia team or its products and is not endorsed or supported by them, and that the Aurelia name, logo, designs and other Aurelia marks belong to the Aurelia team or whoever else holds the rights to them. The Antora site footer SHALL carry the rights note on the left and "Built with Antora" on the right.

#### Scenario: Note in the docs [unit]
- **WHEN** `README.md`, `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/index.adoc` are read
- **THEN** each names no relationship with the Aurelia team and says the Aurelia marks belong to their rights holders

### Requirement: Docs header links Aurelia
The documentation site header SHALL link "Aurelia" to https://aurelia.io before "Aurelia docs" (https://docs.aurelia.io) and "GitHub", in light and dark mode and in the narrow-width menu.

#### Scenario: Header links
- **WHEN** any page of the documentation site is open
- **THEN** the header links "Aurelia", "Aurelia docs" and "GitHub" in that order

### Requirement: Help links lead to answers
Every notice that links to Troubleshooting SHALL have an entry on the Troubleshooting page that names its text. The install steps in `README.md`, `docs/user-guide.md` and the Antora start page SHALL clone https://github.com/rar91279/devtools.git; links that credit the original project SHALL stay on github.com/aurelia/devtools.

#### Scenario: Navigation notices are explained [unit]
- **WHEN** the Troubleshooting page is read
- **THEN** it contains "nothing rendered to scroll to" and "Could not open the component class in Sources"

#### Scenario: Install steps [unit]
- **WHEN** the three files are read
- **THEN** each `git clone` line names the fork, and the credit link to the original project is still there

### Requirement: One full guide
The Antora pages SHALL be the only full guide. `docs/user-guide.md` SHALL hold only the relationship note, the 5-minute introduction, the install steps, links to the published pages in nav order, and Timeline facts that the Timeline page does not have yet.

#### Scenario: Nothing lost [manual]
- **WHEN** QA reads the comparison list of the change against the old `docs/user-guide.md`
- **THEN** each old section is marked same, moved, dropped with a reason, or kept

### Requirement: Plugin types are linked
The Plugins page SHALL link the declaration file and say in at most three sentences how to use it.

#### Scenario: Link [unit]
- **WHEN** the Plugins page is read
- **THEN** it links the attachment and the file exists

### Requirement: Text and skill for agents
The docs SHALL offer a text of at most 10 lines for the AGENTS.md of an app and one skill file of at most 60 lines for the debugging loop. Both SHALL name only tools, actions and areas that exist.

#### Scenario: Nothing stale [unit]
- **WHEN** the docs, the AGENTS.md text and the skill are read
- **THEN** every `aurelia_*` name, action and area in them is in the discovery answer

### Requirement: Limits said plainly
The Agent tools page SHALL say that an agent which controls Chrome can run any script in the page, that the setting prevents accidents only, and that Hide values covers the answers of our tools only.

#### Scenario: Limits [unit]
- **WHEN** the page is read
- **THEN** it holds these three statements

### Requirement: The backlog says what is left
At the end of a round every row of `docs/team/backlog.md` that was built, merged into another or found wrong SHALL say so with the commit or the proof. Two rows SHALL NOT describe the same open point.

#### Scenario: Row built later [unit]
- **WHEN** a row of an older round was built by a later one
- **THEN** its state names that round or commit

#### Scenario: Same point twice [unit]
- **WHEN** two rows describe the same open point
- **THEN** one is left open and the other names it
