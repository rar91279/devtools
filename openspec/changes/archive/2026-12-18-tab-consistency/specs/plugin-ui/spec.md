## MODIFIED Requirements

### Requirement: Plugin content rendering
`<plugin-content>` SHALL render rows as a property list (read-only except rows with `edit`), tables as a `<table>` with headers and plain-text cells (strings unquoted, an empty string blank), actions as buttons (a labelled select first when they have choices) and the summary as muted text, all as text. It SHALL show "<label> failed: <message>" with Retry on error, "Took <n> ms" when slow, and "<label> has nothing to show yet." with Refresh for no content.

#### Scenario: Error and retry [unit]
- **WHEN** a plugin result has `error: 'boom'`
- **THEN** "Cart failed: boom" is shown with a Retry button that re-pulls

#### Scenario: Markup stays text [unit]
- **WHEN** a row value is the string `<b>x</b>`
- **THEN** the literal text `<b>x</b>` is shown

#### Scenario: Cut content [unit]
- **WHEN** a plugin result was cut at the content limit
- **THEN** "Some content was left out (limit reached)." is shown

#### Scenario: Table cells [unit]
- **WHEN** a table row has the cells `"en"` and `""`
- **THEN** the cells read `en` and an empty cell, without quotes

#### Scenario: Empty result [unit]
- **WHEN** the Cart plugin returns no content
- **THEN** "Cart has nothing to show yet." is shown with a Refresh button that re-pulls
