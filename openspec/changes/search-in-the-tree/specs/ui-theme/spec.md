## RENAMED Requirements
- FROM: `### Requirement: DevTools-style filter field`
- TO: `### Requirement: One search row above every tree and list`

## MODIFIED Requirements
### Requirement: One search row above every tree and list
Every tree and list that can be searched SHALL start with one shared `search-row`: full pane width, 26 px high, the pane's background, one hairline below, and a borderless field whose magnifier starts at the first column. While the field has text its right end SHALL show the match count, previous and next where the search steps, and "Clear text". The regex toggle and the pane's view options SHALL follow.

#### Scenario: No pane left out [unit]
- **WHEN** the templates are read in a unit test
- **THEN** Components, Services, Resources, Messaging (Messages and Subscribers), Store (Filter actions, Find in state), Router, Timeline, Profiler, i18n keys and Filter properties each have a `search-row` with a count, and no other template holds an `input type="search"`

#### Scenario: Elements pane and pop-ups [unit]
- **WHEN** the Elements pane's toolbar and the command palette are read
- **THEN** Find component has the same field, count and focus look inside the toolbar, and the palette keeps its own field

#### Scenario: Empty and with text [unit]
- **WHEN** a row with stepping is empty and then gets text
- **THEN** it shows only the field, then the field, the count, "Previous match", "Next match" and "Clear text"

#### Scenario: Clear text [unit]
- **WHEN** the user presses "Clear text"
- **THEN** the field is empty and has the focus, and the list is shown as after deleting the text by hand

#### Scenario: Narrow row [e2e]
- **WHEN** the Components pane is 280 px wide and its search has text
- **THEN** the field is at least 90 px wide (80 px with a pressed "Still activating"), the count, the steps and "Clear text" are inside the row, and of the view options only a pressed "Components only" or "Still activating" is shown, the latter as its number "(<n>)"

### Requirement: Filter field colours
A focused search field SHALL turn the hairline of its row into a 2 px line in `--filter-focus` (light `#0b57d0`, dark `#a8c7fa`), and in forced colors the row SHALL get an outline in the system highlight colour. An invalid pattern SHALL draw that line in `--danger`.

#### Scenario: Dark theme
- **WHEN** DevTools uses the dark theme and the Timeline filter has focus
- **THEN** the line under the field is `#a8c7fa` and the field has no box

### Requirement: Filter field text
A search row's "Clear text" (×) button SHALL show only while the field has text. Placeholders SHALL name what they filter ("Filter events", "Filter services", "Filter messages", "Filter subscribers", "Filter properties", "Filter actions"), except "Find route" in the Router and "Find component" in the Components tab and the sidebar, where Enter steps through matches. Accessible names SHALL stay specific (for example "Filter events").

#### Scenario: Clear control
- **WHEN** the Timeline filter is empty and the user types `click`
- **THEN** "Clear text" appears, and the field's placeholder is "Filter events"

### Requirement: Filter regular expression toggle
The Filter fields of the Timeline, Messaging (Messages and Subscribers) and Services SHALL have a `.*` button inside the search row with `aria-label` and title "Use regular expression" and `aria-pressed`. When pressed, the text SHALL be read as a case-insensitive regular expression (each line of a multi-line text is anchored on its own); otherwise it SHALL match as a case-insensitive substring. All filters SHALL use one shared matcher (`src/sidebar/text-match.ts`).

#### Scenario: Pattern keeps both channels
- **GIVEN** channels `refresh`, `user:saved` and others in Messaging › Subscribers
- **WHEN** the toggle is pressed and `refresh|user:saved` is entered
- **THEN** both rows stay visible and `au-devtools.filter-regex.messaging` is `true`

### Requirement: Regular expression errors and memory
An invalid filter pattern SHALL set `aria-invalid="true"` on the input, show the `--danger` line with the title "Invalid regular expression" and hide no rows. The toggle state SHALL be remembered per tab in `localStorage` under `au-devtools.filter-regex.<tab>` (`timeline`, `messaging`, `services`); both Messaging fields share it. Find component and Find route SHALL NOT have the toggle, because Enter steps through their matches.

#### Scenario: Invalid pattern hides nothing
- **WHEN** the toggle is on and `click(` is entered in the Timeline filter
- **THEN** the input has `aria-invalid="true"` and the title "Invalid regular expression", and every recorded row stays visible
