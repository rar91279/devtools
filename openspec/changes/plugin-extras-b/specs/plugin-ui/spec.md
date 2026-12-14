## ADDED Requirements

### Requirement: Editable plugin rows
A plugin row with `edit` SHALL be editable in the Plugins tab and in plugin inspector sections like an inspector value ("Click to edit"). Committing SHALL call `editPluginValue` with the plugin id, the row's edit id, the typed value and, for inspector sections, the component id, then pull the content again. A failed edit SHALL show "Could not set <label>: <message>" under the section until a result with another id is shown.

#### Scenario: Edit Items on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user edits Items of "V1 Cart" in the Plugins tab to 7
- **THEN** the row shows 7 after the pull

#### Scenario: Edit Items on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user edits Items of "Cart" to 7, then to `1.5`
- **THEN** the row shows 7, and then "Could not set Items: Items must be a whole number" is shown and Items stays 7

#### Scenario: Read-only rows [unit]
- **WHEN** a plugin row has no `edit`
- **THEN** it is not editable

## MODIFIED Requirements

### Requirement: Plugin content rendering
`<plugin-content>` SHALL render rows as a property list, read-only except rows with `edit` (see "Editable plugin rows"), tables as a `<table>` with column headers, actions as buttons (with a labelled select before the button when the action has choices) and the summary as muted text, all as text only. A plugin error SHALL show "<label> failed: <message>" with Retry; a slow call "Took <n> ms"; cut content "Some content was left out (limit reached)."; a result without content "Nothing to show."

#### Scenario: Error and retry [unit]
- **WHEN** a plugin result has `error: 'boom'`
- **THEN** "Cart failed: boom" is shown with a Retry button that re-pulls

#### Scenario: Markup stays text [unit]
- **WHEN** a row value is the string `<b>x</b>`
- **THEN** the literal text `<b>x</b>` is shown
