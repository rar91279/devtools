## ADDED Requirements

### Requirement: Recent updates section
The inspector SHALL show a section "Recent updates", collapsed by default, after "Bindables and properties". Expanded, it SHALL list the selected component's recent updates newest first as "<time> <target> ← <expression>" with the time as `HH:MM:SS.mmm`, and SHALL refresh when an `update-counts` event names the selected component, at most once per 250 ms.

#### Scenario: Rows after an update [e2e]
- **WHEN** "Flash components on update" is on, Main Counter is selected and the user clicks the fixture's + button
- **THEN** the expanded Recent updates section lists a row with "text ← value"

### Requirement: Recent updates section states
With "Flash components on update" off the section SHALL say "Turn on Flash components on update to record why this component updates." with a "Turn on" button that turns the setting on. With no entries it SHALL say "No updates yet. They appear here when a binding of this component writes to the page.". On Aurelia 1 it SHALL say "Recent updates needs Aurelia 2. Property changes show in the Timeline." with a "Show in Timeline" link.

#### Scenario: Setting off [unit]
- **WHEN** the section is expanded while the setting is off and the user activates "Turn on"
- **THEN** the shell receives `updateHighlight = true`

#### Scenario: Aurelia 1 [unit]
- **WHEN** the inspector shows an Aurelia 1 component
- **THEN** the section says "Recent updates needs Aurelia 2. Property changes show in the Timeline." and offers "Show in Timeline"
