# devtools-settings Specification

## Purpose

Provides the user settings of the DevTools UI (follow selection, hover highlight, theme override), their dialog, and their persistence and sync across the panel and the sidebar.

## Requirements

### Requirement: Settings dialog from the gear
A gear button labelled "Settings" with `aria-haspopup="dialog"` and `aria-expanded` SHALL open a non-modal `role=dialog` labelled "Settings" that contains, in this order, a "Follow Elements selection" checkbox, a "Highlight on hover" checkbox, a "Show Aurelia in the Performance panel" checkbox (`performance-track`) and a "Theme" radio group (Auto, Light, Dark).

#### Scenario: Gear opens the dialog
- **WHEN** the user activates the Settings button in `panel.html`
- **THEN** a dialog named "Settings" is visible, the gear has `aria-expanded="true"`, and focus is on the first control

#### Scenario: Escape closes and restores focus
- **WHEN** the dialog is open and the user presses Escape
- **THEN** the dialog is closed and focus is back on the Settings button

#### Scenario: Outside click closes
- **WHEN** the user clicks outside the open dialog
- **THEN** the dialog closes

#### Scenario: Performance track row order
- **WHEN** the dialog is open
- **THEN** "Show Aurelia in the Performance panel" is the last checkbox, after "Follow Elements selection" and "Highlight on hover", and comes before the Theme group

#### Scenario: Help lines share one class
- **WHEN** the dialog is open
- **THEN** the help line under "Show Aurelia in the Performance panel" carries the `.setting-hint` class and no `.setting-help` element exists

### Requirement: Components tree group
The panel's Settings dialog SHALL show a "Components tree" fieldset after Theme with the three hide checkboxes described in `component-tree-ui` "Tree settings hide rows". Each change SHALL emit the whole setting (`treeHide`), apply at once and announce "Tree rows hidden: <list>" or "All tree rows shown". The sidebar's dialog SHALL NOT show the group.

#### Scenario: Group only in the panel [unit]
- **WHEN** the dialog is opened without a bound tree setting
- **THEN** there is no "Components tree" fieldset

### Requirement: About line in the settings
The Settings dialog SHALL end with a muted `.settings-about` line showing "Aurelia DevTools <version>" from `chrome.runtime.getManifest().version` (read by the debug host, empty when the extension context is gone) and, once Aurelia is detected, "Aurelia <n> on this page". It SHALL contain no links.

#### Scenario: Versions shown [unit]
- **WHEN** the manifest version is 2.0.0, Aurelia 2 is detected and the dialog is open
- **THEN** its last element reads "Aurelia DevTools 2.0.0" and "Aurelia 2 on this page" and holds no `a` element

#### Scenario: Nothing detected [unit]
- **WHEN** no Aurelia version is detected
- **THEN** the line shows only "Aurelia DevTools 2.0.0"

### Requirement: Settings apply immediately
Each control SHALL take effect when changed, without a Save button, and the change SHALL be announced in the live region.

#### Scenario: Theme override
- **WHEN** the user selects Dark in the Theme group
- **THEN** `<html>` has class `dark` and the live region says "Theme set to dark"

#### Scenario: Hover highlight stored
- **WHEN** the user unchecks "Highlight on hover"
- **THEN** the stored value is "false" and the panel's highlight toggle has `aria-pressed="false"`

### Requirement: Settings persistence
Settings SHALL be stored in `localStorage` under `au-devtools.followChromeSelection`, `au-devtools.hoverHighlight` and `au-devtools.theme`, exported as constants from `src/sidebar/preferences.ts`, which is the only place these key strings are written (later features import them); every read and write SHALL be wrapped so storage failures never break the UI, and invalid stored values SHALL fall back to defaults (follow on, highlight on, theme auto).

#### Scenario: Restored after reload
- **WHEN** the user sets theme Light and unchecks follow selection, then reloads the page
- **THEN** the dialog shows Light and follow selection unchecked

#### Scenario: Storage throws
- **WHEN** `localStorage.setItem` and `getItem` are stubbed to throw and the user toggles a setting
- **THEN** the UI reflects the new value and no error is logged to the console

#### Scenario: Invalid stored value
- **WHEN** `au-devtools.theme` holds "purple"
- **THEN** the theme resolves as Auto

### Requirement: Settings sync between surfaces
A settings change in one surface SHALL be applied live in the other surface of the same extension origin.

#### Scenario: Storage event updates the other surface
- **WHEN** `au-devtools.theme` is set to "dark" in localStorage and a `storage` event for that key is dispatched in `sidebar.html`
- **THEN** the sidebar applies class `dark` without reload

### Requirement: Update highlight setting in the dialog
The Settings dialog SHALL contain a "Flash components on update" checkbox directly below "Highlight on hover", unchecked by default, with `aria-keyshortcuts="Alt+U"` and described (`aria-describedby`) by a `.setting-hint` reading "Outlines a component when a binding in its template updates the DOM. (Alt+U)".

#### Scenario: Update checkbox with hint [e2e]
- **WHEN** the Settings dialog is open in `panel.html`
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
The Settings dialog of both surfaces SHALL end, before the About line, with a fieldset "Editor" containing a text field "Project root" (placeholder `C:\dev\my-app`), a select "Open with" (JetBrains IDEs, VS Code, Zed, Custom URL), a text field "URL template" shown only for Custom URL, and a hint below them.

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
