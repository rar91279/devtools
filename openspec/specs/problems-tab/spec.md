# problems-tab Specification

## Purpose

The Problems tab: one list of the errors, warnings, unregistered elements and mixed package versions of the inspected page, with their details and the way to the code and the component.

## Requirements

### Requirement: One list of problems
The Problems tab SHALL list, newest first, page errors, unhandled rejections, lifecycle errors, failed navigations, unregistered elements, Aurelia 2 packages of another version than Aurelia, and the Aurelia warnings the Timeline holds. Each row SHALL show its kind, message, component, source line and time as far as known. Aurelia 1 and Aurelia 2. The list SHALL add nothing that the page collects while nothing records.

#### Scenario: Without a recording [e2e]
- **WHEN** `broken-widget` throws in a hook and a template holds `<user-crad>`, on both fixtures, and nothing records
- **THEN** both are listed, the first with its source line, the second with the component

#### Scenario: Quiet page [e2e]
- **WHEN** the unchanged Aurelia 2 and Aurelia 1 fixtures are open
- **THEN** there is no Problems tab

### Requirement: Repeated problems are one row
Problems with the same kind, message, component and source line SHALL be one row with "(<n> times)" and the newest time, as in the Timeline. When the page has dropped old errors, it SHALL read "(<n>+ times)". A warning SHALL be shown without the prefix `[DEV:aurelia]`, also to agents.

#### Scenario: Three times [unit]
- **WHEN** the same error is thrown three times
- **THEN** one row shows "(3 times)" and the time of the last

#### Scenario: Log full [unit]
- **WHEN** the log holds 200 errors and older ones were dropped
- **THEN** the number of a merged row reads "(3+ times)"

#### Scenario: Prefix of a development build [unit]
- **WHEN** Aurelia warned `[DEV:aurelia] Fixture warning`
- **THEN** the row reads "Fixture warning"

### Requirement: Filter by errors or warnings
With both kinds present the tab SHALL show chips "All", "Errors" and "Warnings" with their counts in parentheses, one pressed at a time, and always the search row "Filter problems". The Warnings view, and All below the list, SHALL read "Aurelia warnings appear here while the Timeline records." with a button to the Timeline, only while it does not record, in All also only without a listed warning or filter text.

#### Scenario: Only errors [unit]
- **WHEN** the list holds two errors and no warning
- **THEN** no chips are shown

#### Scenario: Warnings view [unit]
- **WHEN** the Timeline does not record and "Warnings" is pressed
- **THEN** the line and the button to the Timeline are shown

#### Scenario: Counts [unit]
- **WHEN** the list holds two errors and one warning
- **THEN** the chips read "All (3)", "Errors (2)" and "Warnings (1)"

#### Scenario: Line in All [unit]
- **WHEN** the list holds one error, nothing records and All is shown
- **THEN** the line and its button stand below the list; they are gone once the Timeline records, a warning is listed or the filter has text

### Requirement: Problem detail
Selecting a row SHALL show the whole message, causes, the stack, "Select in Components", the docs link of an Aurelia error, "Show in Timeline" when the row was recorded, and Sources and Editor. An unregistered element SHALL say in words what to do. The error detail SHALL be the same component as in the Timeline. When the selected problem repeats, the detail SHALL follow the newest one, its component and its Timeline row. Another page or frame SHALL clear the selection.

#### Scenario: Repeat in another instance [unit]
- **WHEN** the selected error belongs to a detached component and a new instance throws it again
- **THEN** "Select in Components" is enabled and selects the new instance

#### Scenario: Reload with the same error [unit]
- **WHEN** an error is selected, the page is reloaded and throws it again
- **THEN** no row is selected

#### Scenario: Error with a stack [e2e]
- **WHEN** the user selects the `broken-widget` row and activates Sources
- **THEN** the Sources panel shows the line

#### Scenario: Unregistered element [unit]
- **WHEN** the row of `<user-crad>` is selected
- **THEN** the detail says to import or register it or check the spelling, as visible text

### Requirement: Advice without page text
The advice of a problem SHALL be a constant sentence. The tag, component and versions SHALL stand in the message and the component field.

#### Scenario: Unregistered element [unit]
- **WHEN** the row of `<user-crad>` in `app` is selected
- **THEN** the advice says to check the spelling in the component's template and names neither

### Requirement: Clear problems
Clear SHALL empty the error log of the inspected frame, the error badges of that frame in the tree and the list. Problems that are still true SHALL come back with the next read. An error cleared elsewhere, such as in the Elements pane, SHALL leave the list with the next read.

#### Scenario: Badges go too [unit]
- **WHEN** the user presses Clear with an error on `counter`
- **THEN** the list and the badge of `counter` are gone and the empty text is shown

### Requirement: Double-click on a problem
A double-click on a row of Problems SHALL do what Alt+Enter does on it: select its component. A problem without one SHALL do nothing.

#### Scenario: Component of a problem [unit]
- **WHEN** a problem names a component and its row is double-clicked
- **THEN** that component is selected in Components
