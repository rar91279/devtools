## MODIFIED Requirements

### Requirement: One top level per app
When the page has more than one Aurelia 2 app, the names tree SHALL show one top-level row per app (the name the app switcher shows, "App <n>" while it is not known) with the four groups below each; with one app there SHALL be no app level.

#### Scenario: Two apps (unit)
- **GIVEN** a snapshot with two apps
- **WHEN** the tab renders
- **THEN** the tree's top level has the two names of the app switcher, each with its own groups
