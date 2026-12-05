# devtools-settings Specification

## Purpose

Provides the user settings of the DevTools UI (follow selection, hover highlight and more; the theme always follows DevTools), their Settings page, and their persistence and sync across the panel and the sidebar.

## Requirements

### Requirement: Settings page from the gear
A gear button labelled "Settings" with `aria-expanded` and `aria-controls="settings-page"` SHALL replace the content below the header with a Settings page, in the Aurelia panel and in the Elements pane. The page SHALL be a `region` labelled by its heading "Settings" (`h2`, `tabindex="-1"`), start with a "Back" button (`aria-label` "Back to <tab name>" in the panel, "Back to inspector" in the pane), and contain, in this order, the fieldsets "General" ("Follow Elements selection", "Highlight on hover", "Flash components on update", "Show Aurelia in the Performance panel"), "Components tree" (panel only), "Timeline" (panel only, buffer size), "Editor", the "Keyboard shortcuts" section, and the About line. There is no theme control: the theme follows DevTools (`ui-theme` "Theme resolution"). Settings SHALL never be a tab: the tab list is hidden while the page is open and Alt+[ / Alt+] do nothing. The views the page covers SHALL stay mounted underneath (the panel's tabs keep their layout with `visibility: hidden`, so scroll positions and virtual lists survive; the pane restores its scroll position), and their shortcuts SHALL not act while covered. Back, Escape inside the page and the gear SHALL close the page, show the view that was open with its selection, scroll position and expanded rows unchanged, return focus to the gear and announce the view's name. Opening SHALL focus the heading (or the requested field) and announce "Settings". An outside click SHALL not close the page. Every change SHALL still apply at once through `onSettingChange`, with the existing setting keys, pref keys and defaults.

#### Scenario: Gear opens the page
- **WHEN** the user activates the Settings button in `panel.html`
- **THEN** the region "Settings" fills the content area, the tab list is hidden, the gear has `aria-expanded="true"`, focus is on the "Settings" heading and "Settings" is announced

#### Scenario: Back restores the open tab
- **GIVEN** the Timeline tab is open
- **WHEN** the user opens Settings and activates "Back to Timeline"
- **THEN** the Timeline tab is selected again, focus is on the Settings button and "Timeline" is announced

#### Scenario: Virtual tree keeps its scroll position
- **GIVEN** the Components tree is scrolled to its last row
- **WHEN** the user opens Settings, toggles "Hide template controllers" and goes back
- **THEN** the tree still shows the rows near its end

#### Scenario: Field link
- **WHEN** the user activates "Change buffer size" in the Timeline, or Open in editor without an editor set up
- **THEN** the Settings page opens with focus on the buffer size field, or on the missing editor field

#### Scenario: Elements pane
- **WHEN** the user opens Settings in the Elements pane and presses Escape
- **THEN** the page lists General, Editor and Keyboard shortcuts (no Components tree, no Timeline), and Escape brings back the same inspected component with focus on the gear

#### Scenario: Polling stops while open [unit]
- **WHEN** Settings is open over the Services tab
- **THEN** the Services tab stops polling and reads again when Settings closes

#### Scenario: Help lines share one class
- **WHEN** the page is open
- **THEN** the help line under "Show Aurelia in the Performance panel" carries the `.setting-hint` class and no `.setting-help` element exists

### Requirement: Keyboard shortcuts section
The Settings page SHALL list every shortcut from `src/shared/shortcuts.ts` in a "Keyboard shortcuts" section (`h3 id="settings-shortcuts"`, `tabindex="-1"`), one table per area in the order the areas first appear (caption = area, columns "Keys" and "Action", keys in `<kbd>`). A unit test SHALL fail when the table and the rows of the Antora `shortcuts.adoc` differ.

#### Scenario: Table lists the editor shortcut [unit]
- **WHEN** the Settings page is rendered
- **THEN** the "Inspector" table has a row "Alt+Shift+O" / "Open in editor (not while typing in a text field)"

### Requirement: Question mark opens the shortcuts
Pressing `?` (by `event.key`, without Ctrl, Alt or Meta) outside a text field (`input`, `textarea`, `select`, contenteditable) SHALL open the Settings page with focus on the "Keyboard shortcuts" heading, on both surfaces, and prevent the default action.

#### Scenario: de-DE question mark [unit]
- **WHEN** a keydown with `key: '?'`, `shiftKey: true`, `code: 'Minus'` reaches the shell outside a text field
- **THEN** Settings opens at "Keyboard shortcuts"

#### Scenario: Typing in a filter [unit]
- **WHEN** the same key is pressed in a text field
- **THEN** the field gets `?` and Settings stays closed

### Requirement: Components tree group
The panel's Settings page SHALL show a "Components tree" fieldset after the checkboxes with the three hide checkboxes described in `component-tree-ui` "Tree settings hide rows". Each change SHALL emit the whole setting (`treeHide`), apply at once and announce "Tree rows hidden: <list>" or "All tree rows shown". The Elements pane's page SHALL NOT show the group.

#### Scenario: Group only in the panel [unit]
- **WHEN** the page is rendered without a bound tree setting
- **THEN** there is no "Components tree" fieldset

### Requirement: About line in the settings
The Settings page SHALL end with a muted `.settings-about` line showing "Aurelia DevTools <version>" from `chrome.runtime.getManifest().version` (read by the debug host, empty when the extension context is gone) and, once Aurelia is detected, "Aurelia <n> on this page". It SHALL end with the link "All shortcuts and docs" to the user guide's Keyboard shortcuts section, opened in a new tab.

#### Scenario: Versions shown [unit]
- **WHEN** the manifest version is 2.0.0, Aurelia 2 is detected and the page is open
- **THEN** its last element reads "Aurelia DevTools 2.0.0" and "Aurelia 2 on this page" and links "All shortcuts and docs"

#### Scenario: Nothing detected [unit]
- **WHEN** no Aurelia version is detected
- **THEN** the line shows only "Aurelia DevTools 2.0.0"

### Requirement: Settings apply immediately
Each control SHALL take effect when changed, without a Save button, and the change SHALL be announced in the live region.

#### Scenario: Hover highlight stored
- **WHEN** the user unchecks "Highlight on hover"
- **THEN** the stored value is "false" and the panel's highlight toggle has `aria-pressed="false"`

### Requirement: Settings persistence
Settings SHALL be stored in `localStorage` under `au-devtools.followChromeSelection` and `au-devtools.hoverHighlight`, exported as constants from `src/sidebar/preferences.ts`, which is the only place these key strings are written (later features import them); every read and write SHALL be wrapped so storage failures never break the UI, and invalid stored values SHALL fall back to defaults (follow on, highlight on); a leftover `au-devtools.theme` from older versions SHALL be ignored.

#### Scenario: Restored after reload
- **WHEN** the user unchecks follow selection, then reloads the page
- **THEN** the Settings page shows follow selection unchecked

#### Scenario: Storage throws
- **WHEN** `localStorage.setItem` and `getItem` are stubbed to throw and the user toggles a setting
- **THEN** the UI reflects the new value and no error is logged to the console

#### Scenario: Invalid stored value
- **WHEN** `au-devtools.theme` holds "dark" from an older version and DevTools reports the light theme
- **THEN** `<html>` has class `light`

### Requirement: Settings sync between surfaces
A settings change in one surface SHALL be applied live in the other surface of the same extension origin.

#### Scenario: Storage event updates the other surface
- **WHEN** `au-devtools.followChromeSelection` is set to "false" in localStorage and a `storage` event for that key is dispatched in `panel.html`
- **THEN** the panel's follow selection is off without reload

### Requirement: Update highlight setting in the dialog
The Settings page SHALL contain a "Flash components on update" checkbox directly below "Highlight on hover", unchecked by default, with `aria-keyshortcuts="Alt+U"` and described (`aria-describedby`) by a `.setting-hint` reading "Outlines a component when a binding in its template updates the DOM. (Alt+U)".

#### Scenario: Update checkbox with hint [e2e]
- **WHEN** the Settings page is open in `panel.html`
- **THEN** a checkbox named "Flash components on update" follows "Highlight on hover", is unchecked, has `aria-keyshortcuts="Alt+U"` and its description contains "binding in its template"

#### Scenario: Toggle announced [unit]
- **WHEN** the user checks "Flash components on update"
- **THEN** the live region says "Update highlighting on"

### Requirement: Update highlight preference
The update highlight setting SHALL be stored in `localStorage` under `au-devtools.updateHighlight`, exported as `PREF_UPDATE_HIGHLIGHT` from `src/sidebar/preferences.ts`, read with `parseBoolean` and defaulting to off, and SHALL be applied live in the other surface through the existing `storage` listener (`syncSetting`).

#### Scenario: Default off [unit]
- **WHEN** `au-devtools.updateHighlight` is absent or holds "maybe"
- **THEN** the setting reads off

#### Scenario: Synced between surfaces [unit]
- **WHEN** a `storage` event sets `au-devtools.updateHighlight` to "true" while the sidebar shell is attached
- **THEN** the sidebar shows the setting on without reload

### Requirement: Editor settings
The Settings page of both surfaces SHALL show, before the Keyboard shortcuts section, a fieldset "Editor" containing a text field "Project root" (placeholder `C:\dev\my-app`), a select "Open with" (JetBrains IDEs, VS Code, Zed, Custom URL), a text field "URL template" shown only for Custom URL, and a hint below them.

#### Scenario: Custom template field [unit]
- **WHEN** the user selects "Custom URL"
- **THEN** the "URL template" field is shown and focused, and it is hidden again for VS Code

#### Scenario: Default [unit]
- **WHEN** nothing is stored
- **THEN** the project root is empty and "Open with" is JetBrains IDEs

### Requirement: Editor settings hint
The Editor group's `.setting-hint` SHALL read "Placeholders: {path}, {relativePath}, {line}, {column}". With JetBrains IDEs selected it SHALL add 'Needs the IDE built-in server with Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests" on.'.

#### Scenario: JetBrains hint [unit]
- **WHEN** "Open with" is JetBrains IDEs
- **THEN** the hint names the placeholders and the "Allow unsigned requests" setting, and the JetBrains sentence is gone for Custom URL

### Requirement: Editor settings persistence
The editor settings SHALL be stored as `au-devtools.editor` (`{ root, preset, template }`), applied at once, and synced between the panel and the sidebar through the `storage` event. A Custom URL without `{path}` or `{relativePath}` SHALL set `aria-invalid` on the field with the title "The template needs {path} or {relativePath}" and SHALL NOT be stored.

#### Scenario: Sync between surfaces
- **WHEN** the project root is set in the panel's settings
- **THEN** the sidebar's settings show the same root without reopening DevTools

#### Scenario: Invalid template [unit]
- **WHEN** the user enters `myeditor://open` as the template
- **THEN** the field is invalid with that title and the stored value is unchanged

### Requirement: Detected project root in the Editor group
When the dev server publishes a project folder, the Editor group SHALL show it under "Project root": the field's placeholder is the detected path; with an empty root the hint (`#editor-root-hint`, referenced by the field's `aria-describedby`) reads "Detected from your dev server: <root>." with a button "Use this folder"; with a different saved root the hint reads "Your dev server reports a different folder: <root>." with the same button; with an equal root or nothing detected there is no extra row. While a root is detected the group SHALL also show "To edit files on disk from Sources, connect this folder in Sources > Workspace.". "Use this folder" SHALL save the root through the existing editor prefs, move focus to the Project root field and announce "Project root set to <root>" (also announced when the root is typed).

#### Scenario: Empty root shows the detected folder [unit]
- **WHEN** the root is empty and `C:\dev\my-app` is detected
- **THEN** the Project root placeholder is `C:\dev\my-app`, the hint and "Use this folder" are shown, and nothing is stored

#### Scenario: Use this folder [unit]
- **WHEN** the user activates "Use this folder"
- **THEN** `au-devtools.editor` stores root `C:\dev\my-app`, the hint row disappears and "Project root set to C:\dev\my-app" is announced

#### Scenario: Settings show the fixture folder [e2e]
- **WHEN** Settings are opened on the v2 fixture with no saved root
- **THEN** the hint names the fixture folder and "Use this folder" saves it

### Requirement: Link handling hint in the Editor group
The Editor group of the Settings page on both surfaces SHALL show, after the editor settings hint, the line "To open links from the Console and other DevTools panels in your editor, choose AureliaDevTools in DevTools Settings > Preferences > Extensions > Link handling." It SHALL be static text with no control, shown whatever the editor settings are.

#### Scenario: Hint in the panel and the pane [unit]
- **WHEN** the Settings page renders in the panel and in the Elements pane
- **THEN** the Editor group contains that sentence once

#### Scenario: Hint in the real Settings page [e2e]
- **WHEN** the user opens Settings in the Aurelia panel
- **THEN** the Editor group shows the Link handling sentence

### Requirement: Record origins setting
The panel's Settings > General SHALL show the checkbox "Record where actions and messages come from" with the hint "Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower.", off by default and stored under the pref key `recordOrigins`. Its value SHALL be sent to the hook with `setOriginCapture` on connect, after a reload and on change. The Elements pane's Settings SHALL NOT show it.

#### Scenario: Pushed to the hook [unit]
- **WHEN** the user turns the setting on
- **THEN** the debug host calls `setOriginCapture(true)` and the pref `recordOrigins` is saved
