## ADDED Requirements

### Requirement: One keyboard for every search row
In every search row Escape SHALL clear the text and, in an empty field, move the focus to the list below; it SHALL always be handled, so DevTools never sees it. ArrowDown SHALL move the focus to the first match or the list's tab stop. Enter and Shift+Enter SHALL step where the search steps; elsewhere Enter SHALL move to the first row. A key pressed before the typing pause ends or before the page has answered SHALL act on the list of the typed text, and SHALL do nothing when the user types on or moves the focus meanwhile. This SHALL be code of `search-row`, not of the tabs.

#### Scenario: Every pane [unit]
- **WHEN** each pane with a search row gets Escape with text, Escape without text and ArrowDown
- **THEN** the text goes, then the list has the focus, then again the list has the focus, and every key event was default-prevented

#### Scenario: Enter straight after typing [unit]
- **WHEN** the user types "wizard" in Filter messages and presses Enter within 150 ms
- **THEN** the first message that matches "wizard" is selected and has the focus

#### Scenario: Elements pane [unit]
- **WHEN** the drop-down of Find component is open and the user presses Escape
- **THEN** the text is empty and the drop-down is closed

### Requirement: Search row at narrow width
Below 320 px a search row with text SHALL shorten the count to its number, with the full text in the title, and SHALL leave out the word "Regex", Expand all and Clear counts. A button that changes which rows are shown SHALL NOT be hidden at any width. No invisible control SHALL keep space between two visible ones.

#### Scenario: Framework at 280 px [e2e]
- **WHEN** Resources is 280 px wide and the filter has text
- **THEN** "Framework" is visible and the field is at least 80 px wide

#### Scenario: Track updates on [e2e]
- **WHEN** Track updates is on in Components with and without text
- **THEN** every button in the row is visible and the space between two buttons is the same

### Requirement: Search words and marks
A search that steps through matches SHALL be called "Find …" (Components, Router); a search that hides the other rows SHALL be called "Filter …". The match SHALL be marked in the row names with one shared colour. Regular expressions SHALL be offered in every list filter; not in Components, which has search words, nor in Router, Filter properties and Filter state, which search small sets.

#### Scenario: Same mark [unit]
- **WHEN** the styles are read
- **THEN** one rule sets the colours of `mark` and no pane overrides it

## MODIFIED Requirements

### Requirement: One search row above every tree and list
Every tree and list that can be searched SHALL start with one shared `search-row`: full pane width, 26 px high, the pane's background, one hairline below, and a borderless field whose magnifier stands in line with the first thing below it (the arrows of a tree, the text of a column header or list). While the field has text its right end SHALL show the match count, previous and next where the search steps, and "Clear text". The regex toggle and the pane's view options SHALL follow.

#### Scenario: No pane left out [unit]
- **WHEN** the templates are read in a unit test
- **THEN** Components, Services, Resources, Messaging (Messages and Subscribers), Store (Filter actions, Filter state), Router, Timeline, Profiler, i18n keys and Filter properties each have a `search-row` with a count, and no other template holds an `input type="search"`

#### Scenario: Elements pane and pop-ups [unit]
- **WHEN** the Elements pane's toolbar and the command palette are read
- **THEN** Find component renders the shared `search-row` inside the toolbar with a drop-down for its results, because the pane has no tree, and the palette has the same magnifier and focus line

#### Scenario: Empty and with text [unit]
- **WHEN** a row with stepping is empty and then gets text
- **THEN** it shows only the field, then the field, the count, "Previous match", "Next match" and "Clear text"

#### Scenario: Clear text [unit]
- **WHEN** the user presses "Clear text"
- **THEN** the field is empty and has the focus, and the list is shown as after deleting the text by hand

#### Scenario: Narrow row [e2e]
- **WHEN** the Components pane is 280 px wide and its search has text
- **THEN** the field is at least 80 px wide, the count as a number, the steps, "Clear text" and "Components only" as an icon are inside the row, and "Still activating" shows as its number "(<n>)"
