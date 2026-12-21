## ADDED Requirements

### Requirement: First minute on the start page
The Antora start page and the user guide's "Install and open" SHALL name the three surfaces (Aurelia panel, Elements pane, Sources pane) and give a four-step "First minute" list; the panel reference (header, status bar, toolbars, keys, command palette) SHALL live on the "Panel basics" page and in the matching user-guide section.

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
