## MODIFIED Requirements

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

### Requirement: 5-minute introduction
The Antora site SHALL have a "5-minute introduction" page first in its nav, and `docs/user-guide.md` SHALL have the same section near its top. It SHALL take a new user through six steps: install, open the Aurelia panel, pick a component, edit a value, see why it updated, and record the Timeline, using only labels and keys the extension shows, and end with links to the Components, Timeline and Profiler pages.

#### Scenario: First in the nav [unit]
- **WHEN** the docs structure check reads `nav.adoc` and the guide
- **THEN** the first nav entry is the 5-minute introduction and the guide has the section "5-minute introduction" before "Install and open"

#### Scenario: Words exist in the UI [manual]
- **WHEN** a reader follows the six steps on an Aurelia 2 page
- **THEN** every label, key and section name the page names is on screen

### Requirement: First minute on the start page
The Antora start page SHALL name the three surfaces (Aurelia panel, Elements pane, Sources pane) and give a four-step "First minute" list; the panel reference (header, status bar, toolbars, keys, command palette) SHALL live on the "Panel basics" page.

#### Scenario: Start page [unit]
- **WHEN** `index.adoc` is read
- **THEN** it has a "First minute" list, links `panel-basics.adoc` and `sources-pane.adoc`, and no "status bar" paragraph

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
The agent set-up on the Agent tools page SHALL give the Chrome flags (`--remote-debugging-port=9222` with `--user-data-dir=<folder>`, the extension loaded in that profile) apart from the chrome-devtools-mcp flags (`--browserUrl`, `--categoryExperimentalThirdParty=true`), and one ready MCP config snippet.

#### Scenario: Guide text [unit]
- **WHEN** the agent set-up section is read
- **THEN** `--browserUrl` appears only in the MCP part and `--user-data-dir` in the Chrome part

### Requirement: Help links lead to answers
Every notice that links to Troubleshooting SHALL have an entry on the Troubleshooting page that names its text. The install steps in `README.md`, `docs/user-guide.md` and the Antora start page SHALL clone https://github.com/rar91279/devtools.git; links that credit the original project SHALL stay on github.com/aurelia/devtools.

#### Scenario: Navigation notices are explained [unit]
- **WHEN** the Troubleshooting page is read
- **THEN** it contains "nothing rendered to scroll to" and "Could not open the component class in Sources"

#### Scenario: Install steps [unit]
- **WHEN** the three files are read
- **THEN** each `git clone` line names the fork, and the credit link to the original project is still there

## ADDED Requirements

### Requirement: One full guide
The Antora pages SHALL be the only full guide. `docs/user-guide.md` SHALL hold only the relationship note, the 5-minute introduction, the install steps, links to the published pages in nav order, and Timeline facts that the Timeline page does not have yet.

#### Scenario: Nothing lost [manual]
- **WHEN** QA reads the comparison list of the change against the old `docs/user-guide.md`
- **THEN** each old section is marked same, moved, dropped with a reason, or kept
