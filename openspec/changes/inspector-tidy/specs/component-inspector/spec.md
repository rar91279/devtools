## ADDED Requirements

### Requirement: Header actions in words
The inspector header SHALL show the buttons "Elements", "Sources" and "Editor" with icon and text in the panel and the pane (accessible names "Reveal in Elements panel", "Open in Sources", "Open in editor"), followed by "More actions" (`⋯`) whose menu holds "Scroll into view", "Log to console", "Copy as JSON" and, in the panel, "Show in Services". Below 260 px inspector width the three buttons SHALL move into the menu as its first items.

#### Scenario: Pane header [e2e]
- **WHEN** a component is inspected in the Elements pane at the default width
- **THEN** the header shows "Elements", "Sources" and "Editor" as text

#### Scenario: Menu items [unit]
- **WHEN** the user opens "More actions" in the panel at 600 px
- **THEN** the menu lists exactly "Scroll into view", "Log to console", "Copy as JSON", "Show in Services"

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Custom attributes, Context, Route, Slots, Updates, plugin sections, a group "Internals" and Evaluate. "Internals" SHALL be collapsed by default, remembered, show the subtitle "Controller, lifecycle hooks, computed, reactivity, dependency injection, definition, template" and contain those sections in that order. Lists SHALL render through `<property-list>`, Reactivity through `<tree-view>`.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller, Lifecycle hooks or Reactivity header is visible and "Internals" has `aria-expanded="false"`

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

### Requirement: Implemented lifecycle hooks only
The Lifecycle hooks section SHALL list only the hooks the component implements, with their count in the header, and SHALL say "This component implements no lifecycle hooks." when there are none.

#### Scenario: No hooks [unit]
- **WHEN** the snapshot has no implemented hook
- **THEN** the header reads "Lifecycle hooks 0" and the body says "This component implements no lifecycle hooks."

### Requirement: Updates section
On Aurelia 2, while the update-tracking setting is on, the inspector SHALL show a section "Updates" (collapsed by default) with the rows, refresh and empty text of the former "Recent updates" section unchanged. While the setting is off and on Aurelia 1 the section SHALL not be rendered.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off
- **THEN** no "Updates" section exists

#### Scenario: Rows after an update [e2e]
- **WHEN** the setting is on, Main Counter is selected and the user clicks the fixture's + button
- **THEN** the expanded Updates section lists a row with "text ← value"

### Requirement: Evaluate with one button
Evaluate SHALL have one "Run" button. After a result it SHALL show a link button "Log to console" (`aria-label` "Log the result of the expression to the Console") that logs the value to the page console and announces "Logged to the Console". There SHALL be no hint paragraph.

#### Scenario: Log after a result [unit]
- **WHEN** the user runs `this.value` and activates "Log to console"
- **THEN** `logExpression` is called with that expression and "Logged to the Console" is announced

## REMOVED Requirements

### Requirement: Inspector sections
**Reason**: Replaced by "Inspector section order" with the Internals group.
**Migration**: Expand "Internals" for Controller, hooks, computed, reactivity, DI, definition and template.

### Requirement: Compact header actions
**Reason**: Replaced by "Header actions in words" (the menu no longer repeats visible buttons).
**Migration**: None.

### Requirement: Header text labels in a wide panel
**Reason**: Labels now show at every width of 260 px and more, in both surfaces.
**Migration**: None.

### Requirement: Copy as JSON in the menu only
**Reason**: Merged into "Header actions in words".
**Migration**: None.

### Requirement: Recent updates section
**Reason**: Replaced by "Updates section".
**Migration**: None.

### Requirement: Recent updates section states
**Reason**: The "Turn on" teaser and the Aurelia 1 text go; the section is hidden instead.
**Migration**: Turn on tracking in Settings.

### Requirement: Log result to console in Evaluate
**Reason**: Replaced by "Evaluate with one button".
**Migration**: None.
