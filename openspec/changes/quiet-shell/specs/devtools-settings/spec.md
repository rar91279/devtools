## MODIFIED Requirements

### Requirement: Settings page from the gear
A gear button labelled "Settings" (`aria-expanded`, `aria-controls="settings-page"`) SHALL replace the content below the header with a Settings page in the panel and the pane: a `region` labelled by its heading "Settings" (`h2`, `tabindex="-1"`, no visible focus ring), starting with "Back" and containing, in order, "General" (with "Keep the last [500] Timeline events" in the panel), "Components tree" (panel only), "Editor", a "Keyboard shortcuts" link and the About line. There is no theme control.

#### Scenario: Gear opens the page
- **WHEN** the user activates the Settings button in `panel.html`
- **THEN** the region "Settings" fills the content area, the tab list is hidden, the gear has `aria-expanded="true"`, focus is on the "Settings" heading without a focus ring and "Settings" is announced

#### Scenario: Back restores the open tab
- **GIVEN** the Timeline tab is open
- **WHEN** the user opens Settings and activates "Back to Timeline"
- **THEN** the Timeline tab is selected again, focus is on the Settings button and "Timeline" is announced

#### Scenario: Virtual tree keeps its scroll position
- **GIVEN** the Components tree is scrolled to its last row
- **WHEN** the user opens Settings, toggles "Hide template controllers" and goes back
- **THEN** the tree still shows the rows near its end

#### Scenario: Field link
- **WHEN** the user activates "Change limit" in the Timeline, or Open in editor without an editor set up
- **THEN** the Settings page opens with focus on the "Keep the last [500] Timeline events" field, or on the missing editor field

#### Scenario: Elements pane
- **WHEN** the user opens Settings in the Elements pane and presses Escape
- **THEN** the page lists General, Editor and the "Keyboard shortcuts" link (no Components tree, no buffer field), and Escape brings back the same inspected component with focus on the gear

#### Scenario: Polling stops while open [unit]
- **WHEN** Settings is open over the Services tab
- **THEN** the Services tab stops polling and reads again when Settings closes

#### Scenario: Help lines share one class
- **WHEN** the page is open
- **THEN** the help line under "Show Aurelia in the Performance panel" carries the `.setting-hint` class and no `.setting-help` element exists

#### Scenario: Narrow pane [e2e]
- **WHEN** Settings is open in a 200 px wide pane
- **THEN** the page's `scrollWidth` is not larger than its `clientWidth` and the gear is visible

### Requirement: Question mark opens the shortcuts
Pressing `?` (by `event.key`, without Ctrl, Alt or Meta) outside a text field (`input`, `textarea`, `select`, contenteditable) SHALL open the "Keyboard shortcuts" view with focus on its heading, on both surfaces, and prevent the default action.

#### Scenario: de-DE question mark [unit]
- **WHEN** a keydown with `key: '?'`, `shiftKey: true`, `code: 'Minus'` reaches the shell outside a text field
- **THEN** the "Keyboard shortcuts" view opens

#### Scenario: Typing in a filter [unit]
- **WHEN** the same key is pressed in a text field
- **THEN** the field gets `?` and no view opens

## ADDED Requirements

### Requirement: Settings covers views without losing them
Settings SHALL never be a tab: the tab list is hidden while it is open and Alt+[ / Alt+] do nothing. Covered views SHALL stay mounted (panel tabs with `visibility: hidden`, the pane restores its scroll position) and their shortcuts SHALL not act. Every change SHALL apply at once through `onSettingChange` with the existing keys and defaults. At 200 px wide the page SHALL not scroll horizontally.

#### Scenario: Shortcuts inactive while covered [unit]
- **WHEN** Settings is open over the Timeline and the user presses Ctrl+E
- **THEN** recording does not start

### Requirement: Closing Settings
Back (`aria-label` "Back to <tab name>" in the panel, "Back to inspector" in the pane), Escape inside the page and the gear SHALL close Settings, show the view that was open with its selection, scroll position and expanded rows unchanged, return focus to the gear and announce the view name. Opening SHALL focus the heading or the requested field and announce "Settings". An outside click SHALL not close it.

#### Scenario: Outside click [unit]
- **WHEN** Settings is open and the user clicks the panel header outside the page
- **THEN** Settings stays open

### Requirement: Keyboard shortcuts view
The "Keyboard shortcuts" link on the Settings page SHALL open a view with the heading "Keyboard shortcuts" (`h2`, `tabindex="-1"`), a "Back to Settings" button, and every shortcut from `src/shared/shortcuts.ts`, one table per area in the order the areas first appear (caption = area, columns "Keys" and "Action", keys in `<kbd>`). A unit test SHALL fail when the tables and the rows of the Antora `shortcuts.adoc` differ.

#### Scenario: Link opens the view [unit]
- **WHEN** the user activates "Keyboard shortcuts" on the Settings page
- **THEN** the view shows the "Inspector" table with the row "Alt+Shift+O" / "Open in editor (not while typing in a text field)", and "Back to Settings" returns to Settings

### Requirement: Editor hints per preset
The Editor group SHALL show the line "Placeholders: {path}, {relativePath}, {line}, {column}" only when "Open with" is Custom URL. With JetBrains IDEs selected it SHALL show 'Needs the IDE built-in server with Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests" on.'. The Link handling sentence SHALL not be shown in Settings.

#### Scenario: Preset hints [unit]
- **WHEN** "Open with" is VS Code, then Custom URL
- **THEN** no placeholder line is shown for VS Code, and it is shown for Custom URL

## REMOVED Requirements

### Requirement: Keyboard shortcuts section
**Reason**: About 35 rows on the Settings page compete with the settings (W14, H10).
**Migration**: The same tables in the "Keyboard shortcuts" view.

### Requirement: Editor settings hint
**Reason**: Replaced by "Editor hints per preset"; the placeholder line showed for presets where the user types no URL.
**Migration**: None.

### Requirement: Link handling hint in the Editor group
**Reason**: It describes a DevTools setting, not an extension setting, and adds a paragraph to every visit.
**Migration**: The user guide's Open in editor section keeps the sentence.
