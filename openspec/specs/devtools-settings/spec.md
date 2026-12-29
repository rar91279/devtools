# devtools-settings Specification

## Purpose

Provides the user settings of the DevTools UI (follow selection, hover highlight and more; the theme always follows DevTools), their Settings page, and their persistence and sync across the panel and the sidebar.

## Requirements

### Requirement: Settings page from the gear
A gear button labelled "Settings" (`aria-expanded`, `aria-controls="settings-page"`) SHALL replace the content below the header with a Settings page in the panel and the pane: a `region` labelled by its heading "Settings" (`h2`, `tabindex="-1"`, no visible focus ring), starting with "Back". There is no theme control.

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

### Requirement: Settings page groups
The Settings page SHALL contain, in order, the "Keyboard shortcuts" link, "Components" (Follow, Highlight on hover, then in the panel "Hide in the tree" and "Show hidden (cached) components", then Track updates and Outline updates), "Recording" (Performance panel, and in the panel the Timeline limit and Record where they come from), "Privacy" (Hide values, then "Let AI agents change the app"), "Editor" and the About line.

#### Scenario: Group order in the panel
- **WHEN** the user opens Settings in the panel
- **THEN** the Keyboard shortcuts link comes first, then the groups Components, Recording, Privacy and Editor, then the About line

#### Scenario: Track updates under Components [unit]
- **WHEN** the Settings page renders
- **THEN** Track updates and Outline updates are inside the Components group and Recording starts with the Performance panel setting

### Requirement: Question mark opens the shortcuts
Pressing `?` (by `event.key`, without Ctrl, Alt or Meta) outside a text field (`input`, `textarea`, `select`, contenteditable) SHALL open the "Keyboard shortcuts" view with focus on its heading, on both surfaces, and prevent the default action.

#### Scenario: de-DE question mark [unit]
- **WHEN** a keydown with `key: '?'`, `shiftKey: true`, `code: 'Minus'` reaches the shell outside a text field
- **THEN** the "Keyboard shortcuts" view opens

#### Scenario: Typing in a filter [unit]
- **WHEN** the same key is pressed in a text field
- **THEN** the field gets `?` and no view opens

### Requirement: Components tree group
The panel's Settings page SHALL show, inside the Components group after Highlight on hover, a group "Hide in the tree" with the three hide checkboxes described in `component-tree-ui` "Tree settings hide rows". Each change SHALL emit the whole setting (`treeHide`), apply at once and announce "Tree rows hidden: <list>" or "All tree rows shown". The Elements pane's page SHALL NOT show the group.

#### Scenario: Group only in the panel [unit]
- **WHEN** the page is rendered without a bound tree setting
- **THEN** there is no "Hide in the tree" group

### Requirement: About line in the settings
The Settings page SHALL end with a muted `.settings-about` footer showing "Aurelia DevTools <version>" from the manifest `version_name` when present, else `version` (read by the debug host, empty when the extension context is gone), the line "Unofficial fork - original by Aurelia Team" and, once Aurelia is detected, "Aurelia <n> on this page". It SHALL end with the links of "About line links".

#### Scenario: Versions shown [unit]
- **WHEN** the manifest version is 2.0.0, Aurelia 2 is detected and the page is open
- **THEN** its last element reads "Aurelia DevTools 2.0.0", "Unofficial fork - original by Aurelia Team" and "Aurelia 2 on this page" and links "User guide"

#### Scenario: Nothing detected [unit]
- **WHEN** no Aurelia version is detected
- **THEN** the footer shows "Aurelia DevTools 2.0.0", the unofficial fork line and the links, and no "on this page" line

### Requirement: About line links
In the unofficial fork line, "original by Aurelia Team" SHALL link to https://github.com/aurelia/devtools. The footer SHALL end with the links "User guide" (https://rar91279.github.io/devtools/), "Aurelia home page" (https://aurelia.io) and "Aurelia docs" (https://docs.aurelia.io). Every footer link SHALL open in a new tab (`target="_blank"`, `rel="noopener noreferrer"`); the footer SHALL hold no buttons and look the same in the panel and the Elements pane.

#### Scenario: Links [unit]
- **WHEN** the Settings page is open
- **THEN** the footer links "original by Aurelia Team" to https://github.com/aurelia/devtools, "User guide" to https://rar91279.github.io/devtools/, "Aurelia home page" to https://aurelia.io and "Aurelia docs" to https://docs.aurelia.io, each with `target="_blank"` and `rel="noopener noreferrer"`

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

### Requirement: Update highlight preference
The update highlight setting SHALL be stored in `localStorage` under `au-devtools.updateHighlight`, exported as `PREF_UPDATE_HIGHLIGHT` from `src/sidebar/preferences.ts`, read with `parseBoolean` and defaulting to off, and SHALL be applied live in the other surface through the existing `storage` listener (`syncSetting`).

#### Scenario: Default off [unit]
- **WHEN** `au-devtools.updateHighlight` is absent or holds "maybe"
- **THEN** the setting reads off

#### Scenario: Synced between surfaces [unit]
- **WHEN** a `storage` event sets `au-devtools.updateHighlight` to "true" while the sidebar shell is attached
- **THEN** the sidebar shows the setting on without reload

### Requirement: Editor settings
The Settings page of both surfaces SHALL show, before the Keyboard shortcuts button, a fieldset "Editor" containing a text field "Project root" (placeholder `C:\dev\my-app`), a select "Open with" (JetBrains IDEs, VS Code, Cursor, Windsurf, Zed, Dev server (Vite), Custom URL), a text field "URL template" shown only for Custom URL, and the hint the preset needs (see "Editor hints per preset").

#### Scenario: Custom template field [unit]
- **WHEN** the user selects "Custom URL"
- **THEN** the "URL template" field is shown and focused, and it is hidden again for VS Code

#### Scenario: Default [unit]
- **WHEN** nothing is stored and no Vite dev server serves the page
- **THEN** the project root is empty and "Open with" is JetBrains IDEs

#### Scenario: Cursor [unit]
- **WHEN** "Cursor" is chosen and Open in editor runs for line 23 of a file
- **THEN** the link starts with `cursor://file/` and ends with the path, line and column

### Requirement: Editor settings persistence
The editor choice SHALL be stored as `au-devtools.editor` (`{ preset, template, port?, product? }`) and the project root per inspected page origin as `au-devtools.editor-root.<origin>`, both applied at once and synced through the `storage` event to surfaces inspecting the same origin. A Custom URL without `{path}` or `{relativePath}` SHALL set `aria-invalid` on the field with the title "The template needs {path} or {relativePath}" and SHALL NOT be stored.

#### Scenario: Sync between surfaces
- **WHEN** the project root is set in the panel's settings
- **THEN** the sidebar's settings of the same inspected tab show the same root without reopening DevTools

#### Scenario: Invalid template [unit]
- **WHEN** the user enters `myeditor://open` as the template
- **THEN** the field is invalid with that title and the stored value is unchanged

#### Scenario: Two origins [unit]
- **WHEN** the root `C:\dev\app-a` is saved while inspecting `http://localhost:5173` and `C:\dev\app-b` while inspecting `http://localhost:4181`
- **THEN** Open in editor on each origin sends its own root, and a `storage` event for one origin's key leaves the other surface's root unchanged

#### Scenario: Two apps in two tabs [e2e]
- **WHEN** DevTools is open on the v2 fixture and on the v1 fixture in two tabs, a different root is saved in each, and Open in editor runs for a component in each (editor launch stubbed)
- **THEN** each launch URL starts with that tab's root

### Requirement: Project root label names the origin
The Editor group's root field SHALL be labelled "Project root for <host>" (the inspected origin without `http://`), and "Project root" when the origin cannot be read; with no readable origin no root SHALL be stored.

#### Scenario: Label [unit]
- **WHEN** Settings opens while inspecting `http://localhost:5173`
- **THEN** the field is labelled "Project root for localhost:5173"

### Requirement: Global root moves to the first origin once
When `au-devtools.editor` still holds a non-empty `root` and the inspected origin has no own root, the first surface that detects Aurelia on its origin SHALL store that root for that origin and remove `root` from `au-devtools.editor`, keeping preset, template, port and product. Reading the settings on a page without Aurelia, or following a source link, SHALL leave the old root in place. Other origins SHALL start without a saved root.

#### Scenario: Migration [unit]
- **GIVEN** `au-devtools.editor` is `{ root: 'C:\dev\app', preset: 'vscode', template: '' }`
- **WHEN** a surface inspecting `https://example.com` (no Aurelia) loads, then one inspecting `http://localhost:5173` detects Aurelia, then one inspecting `http://localhost:4181` detects Aurelia
- **THEN** the first surface shows no root and moves nothing, `au-devtools.editor-root.http://localhost:5173` is `C:\dev\app`, `au-devtools.editor` is `{ preset: 'vscode', template: '' }`, and the second origin has no root and uses its detected folder

### Requirement: Detected project root in the Editor group
With a detected folder and no saved root, the Project root field SHALL show the detected path as its editable value with the note "Detected from your dev server." (`#editor-root-hint`, in `aria-describedby`) and no "Use this folder" button, storing nothing until the user changes it. A different saved root SHALL show "Your dev server reports a different folder: <root>." with "Use this folder". Clearing the field SHALL remove the saved root.

#### Scenario: Empty root shows the detected folder [unit]
- **WHEN** the root is empty and `C:\dev\my-app` is detected
- **THEN** the Project root field's value is `C:\dev\my-app`, the note "Detected from your dev server." is shown, there is no "Use this folder" button, and nothing is stored

#### Scenario: Clearing a saved root [unit]
- **WHEN** the saved root `C:\dev\other` is cleared while `C:\dev\my-app` is detected
- **THEN** the saved root is removed and the field shows `C:\dev\my-app` with the note

#### Scenario: Settings show the fixture folder [e2e]
- **WHEN** Settings are opened on the v2 fixture with no saved root
- **THEN** the Project root field shows the fixture folder with the note "Detected from your dev server."

### Requirement: Use the detected folder
With an equal root or nothing detected the Editor group SHALL show no extra row. With a different saved root, "Use this folder" SHALL save the detected root through the existing editor prefs, move focus to the Project root field and announce "Project root set to <root>" (also announced when a non-empty root is typed). While a root is detected the Editor group SHALL also show "To edit files on disk from Sources, connect this folder in Sources > Workspace.".

#### Scenario: Use this folder [unit]
- **GIVEN** the saved root is `C:\dev\other` and `C:\dev\my-app` is detected
- **WHEN** the user activates "Use this folder"
- **THEN** `au-devtools.editor-root.<origin>` stores `C:\dev\my-app`, the hint row disappears and "Project root set to C:\dev\my-app" is announced

### Requirement: Record origins setting
The panel's Settings > General SHALL show the checkbox "Record where actions and messages come from" with the hint "Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower.", on by default and stored under the pref key `recordOrigins`. Its value SHALL be sent to the hook with `setOriginCapture` on connect, after a reload and on change. The Elements pane's Settings SHALL NOT show it.

#### Scenario: Pushed to the hook [unit]
- **WHEN** the user turns the setting on
- **THEN** the debug host calls `setOriginCapture(true)` and the pref `recordOrigins` is saved

#### Scenario: Never chosen [unit]
- **WHEN** nothing is stored under `recordOrigins`
- **THEN** the checkbox is on and the hook gets `setOriginCapture(true)`, also without an open panel

#### Scenario: Turned off before [unit]
- **WHEN** `false` is stored
- **THEN** it stays off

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
The "Keyboard shortcuts" link on the Settings page SHALL open a view with the heading "Keyboard shortcuts" (`h2`, `tabindex="-1"`), a "Back to Settings" button, and every shortcut from `src/shared/shortcuts.ts`, in one table with a heading per area in the order the areas first appear (columns "Keys" and "Action", keys in `<kbd>`). A unit test SHALL fail when the table and the rows of the Antora `shortcuts.adoc` differ.

#### Scenario: Link opens the view [unit]
- **WHEN** the user activates "Keyboard shortcuts" on the Settings page
- **THEN** the view shows the group "Any details with the button" with the row "Alt+Shift+O" / "Open in editor", and "Back to Settings" returns to Settings

### Requirement: Editor hints per preset
The Editor group SHALL show the line "Placeholders: {path}, {relativePath}, {line}, {column}" only when "Open with" is Custom URL. With JetBrains IDEs selected it SHALL show 'Turn on "Allow unsigned requests" in the IDE's Settings (search for it). Each running JetBrains IDE uses its own port from 63342.'. The Link handling sentence SHALL not be shown in Settings.

#### Scenario: Preset hints [unit]
- **WHEN** "Open with" is VS Code, then Custom URL
- **THEN** no placeholder line is shown for VS Code, and it is shown for Custom URL

### Requirement: JetBrains IDE choice
With the JetBrains preset, the Editor group SHALL show a select "IDE" and a button "Search again". Switching the preset to JetBrains and "Search again" SHALL scan ports 63342 to 63352 once and list the JetBrains IDEs whose `/api/about` answers as "<productName> (port <p>)" in port order. The choice SHALL be stored as `port` and `product` in `au-devtools.editor` and SHALL set the port of the JetBrains URL.

#### Scenario: Two IDEs [unit]
- **GIVEN** WebStorm answers on 63342 and RustRover on 63343
- **WHEN** the user switches the preset to JetBrains and chooses "RustRover (port 63343)"
- **THEN** `au-devtools.editor` has `port: 63343` and `product: 'RustRover'` and Open in editor requests `http://localhost:63343/api/file/…`

#### Scenario: Search again [unit]
- **WHEN** the user presses "Search again"
- **THEN** each of the 11 ports is asked once

#### Scenario: Other presets [unit]
- **WHEN** the preset is VS Code
- **THEN** there is no "IDE" select and no scan runs

#### Scenario: Pick in real DevTools [e2e]
- **GIVEN** two stub IDEs on test ports
- **WHEN** the user switches the preset to JetBrains, chooses the second one in Settings and presses Open in editor
- **THEN** the second stub receives the file request

### Requirement: JetBrains IDE choice without an answer
The port in use (the stored port, else 63342) SHALL stay selected as "Port <p> (not answering)" when it does not answer, among the found IDEs in port order; with nothing found and nothing stored the only option SHALL be "Port 63342 (no IDE found)". While scanning the select SHALL be disabled with the one option "Searching for JetBrains IDEs…".

#### Scenario: Nothing found [unit]
- **WHEN** no port answers and no port is stored
- **THEN** the "IDE" select has the one option "Port 63342 (no IDE found)"

#### Scenario: Stored IDE closed [unit]
- **WHEN** port 63343 is stored and does not answer
- **THEN** "Port 63343 (not answering)" is selected

### Requirement: Track updates setting
Settings > General SHALL contain a "Track updates" checkbox directly below "Highlight on hover", unchecked by default, with `aria-keyshortcuts="Alt+U"` and the hint "Counts updates in the tree and lists them under Updates. (Alt+U)". Toggling SHALL announce "Track updates on" or "Track updates off".

#### Scenario: Checkbox [unit]
- **WHEN** the Settings page is open in the panel
- **THEN** a checkbox named "Track updates" follows "Highlight on hover", unchecked, and checking it announces "Track updates on"

### Requirement: No IDE scan when Settings opens
Opening Settings with the JetBrains preset already stored SHALL send no request and SHALL show the stored choice as "<productName> (port <p>)", or "Port <p>" when no product name is stored.

#### Scenario: Stored IDE [unit]
- **GIVEN** `au-devtools.editor` holds the JetBrains preset with `port: 63343` and `product: 'RustRover'`
- **WHEN** Settings opens
- **THEN** no `/api/about` request is made and the "IDE" select shows "RustRover (port 63343)"

#### Scenario: Stored port without a name [unit]
- **GIVEN** `au-devtools.editor` holds the JetBrains preset with `port: 63342` and no `product`
- **WHEN** Settings opens
- **THEN** no request is made and the select shows "Port 63342"

### Requirement: Track updates row
The Settings page SHALL render the "Track updates" row while the inspected page runs Aurelia 1 or Aurelia 2. It SHALL appear without reopening Settings when an app is detected.

#### Scenario: Aurelia 1 [unit]
- **WHEN** Settings renders for a shell reporting Aurelia 1
- **THEN** the "Track updates" checkbox is shown

#### Scenario: Aurelia 2 [e2e]
- **WHEN** Settings opens on the v2 fixture
- **THEN** the "Track updates" checkbox is shown

#### Scenario: Aurelia 1 in Chrome [e2e]
- **WHEN** Settings opens on the v1 fixture
- **THEN** the "Track updates" checkbox is shown

### Requirement: Hide values setting
Settings SHALL offer a text field "Hide values of keys matching" holding a case-insensitive pattern, by default `password|passwd|secret|token|authorization|api[-_]?key|cookie|session`. An empty field SHALL turn hiding off. An invalid pattern SHALL show "Not a valid pattern; still using the last one." and SHALL NOT be saved. The setting SHALL persist and apply on both surfaces.

#### Scenario: Default [unit]
- **WHEN** Settings opens on a fresh profile
- **THEN** the field holds the default pattern

#### Scenario: Invalid pattern [unit]
- **WHEN** the user types `token(`
- **THEN** the message shows and exports still hide `token` keys

### Requirement: Let AI agents change the app
Settings SHALL offer the checkbox "Let AI agents change the app", off by default, with a hint that says what it allows and that it is no security boundary. It SHALL persist, apply at once to the open page and be the same on every surface. It SHALL apply to the top page only, whatever frame the panel reads.

#### Scenario: Panel reads an iframe [unit]
- **WHEN** the panel reads only an iframe and the user turns the setting on and off
- **THEN** the top page follows both and the iframe gets neither

#### Scenario: Default [unit]
- **WHEN** Settings opens on a fresh profile
- **THEN** the checkbox is off

#### Scenario: Applies at once [e2e]
- **WHEN** the user turns it on while a page is open
- **THEN** the next `aurelia_act` call works without a reload

### Requirement: Files and clipboard hide matching keys
Store Export, the inspector's Export, Messaging Copy and a property row's Copy as JSON SHALL replace the value of every key matching the pattern, at any depth, with `"[hidden]"`. Values shown in the panel and the Elements pane SHALL stay visible. Profiler Save SHALL apply the pattern only to query parameters in its texts: a profile file holds only the file format's own keys, so a pattern such as `id` or `url` would only break the file.

#### Scenario: Store Export [e2e]
- **WHEN** the v2 fixture Store state holds `auth.token` and the user exports the state
- **THEN** the file holds `"token": "[hidden]"`

#### Scenario: Copy as JSON [unit]
- **WHEN** the user copies an object row holding `password: "x"`
- **THEN** the clipboard JSON holds `"password": "[hidden]"`

#### Scenario: Message on a matching channel [unit]
- **WHEN** the user copies a text payload of the channel `token:changed`
- **THEN** the clipboard holds `"[hidden]"`

#### Scenario: Request address in a profile [unit]
- **WHEN** a profile holds the address `/a?token=abc&tab=b` and the user saves
- **THEN** the file holds `/a?token=[hidden]&tab=b` and still loads

#### Scenario: Hiding off [e2e]
- **WHEN** the field is empty and the state is exported
- **THEN** the file holds the token's value

### Requirement: Name rule in the Components tree group
The Components tree group SHALL offer a "Hide components whose name matches" checkbox with one text field for a case-insensitive regular expression, empty and off by default, kept and shared between the panel and the Elements pane like the other tree settings; an invalid expression SHALL show "Not a valid regular expression" under the field.

#### Scenario: Stored value from before [unit]
- **WHEN** a stored tree setting has no name rule fields
- **THEN** it parses with an empty rule that is off

#### Scenario: Field and error [unit]
- **WHEN** the user types `ux-(` into the field
- **THEN** "Not a valid regular expression" shows under it at once, the field names it with `aria-describedby` and `aria-invalid`, and the text is saved 300 ms after the last key and hides nothing

#### Scenario: Settings order [e2e]
- **WHEN** the panel's Settings page lists its checkboxes
- **THEN** "Hide components whose name matches" follows "Hide framework elements" and comes before "Show hidden (cached) components"

### Requirement: Settings shows the stored editor
Each time Settings opens, on every surface with Settings, the Editor select SHALL show the preset stored in `au-devtools.editor` and the JetBrains IDE select the stored port. The shown preset SHALL be the editor Open in editor uses. A change of one Editor field SHALL NOT overwrite another stored field.

#### Scenario: Stored preset shown [unit]
- **GIVEN** `au-devtools.editor` holds `{ "root": "C:/dev/app", "preset": "zed", "template": "" }`
- **WHEN** Settings opens on the panel and on the Elements pane
- **THEN** the Editor select's value is `zed` and its selected option reads "Zed" on both

#### Scenario: Choice kept after reopening Settings [unit]
- **WHEN** the user changes the Editor select to "VS Code", closes Settings and opens it again
- **THEN** the stored preset is `vscode` and the select shows "VS Code"

#### Scenario: Shown editor is the used editor [unit]
- **GIVEN** the select shows "Zed"
- **WHEN** the user presses Open in editor
- **THEN** the link handed to the opener starts with `zed://file/`

#### Scenario: Other surface keeps the choice [unit]
- **WHEN** the panel's Settings stores Zed and the Elements pane's Settings then changes the project root
- **THEN** the stored preset is still `zed`

#### Scenario: Choice survives reopening DevTools [e2e]
- **WHEN** the user picks "Zed" in the panel's Editor select through a real `change` event, then DevTools is closed and opened again and Settings opens in the panel and in the Elements pane
- **THEN** both selects show "Zed"

### Requirement: Outline updates setting
Directly below "Track updates" Settings SHALL show a checkbox "Outline updates on the page" with the hint "Outlines a component on the page when it updates.", unchecked by default, disabled while Track updates is off, stored as `au-devtools.updateOutline` (`parseBoolean`, default false) and synced between surfaces. Toggling SHALL announce "Outline updates on" or "Outline updates off".

#### Scenario: Default and disabled [unit]
- **WHEN** nothing is stored and Track updates is off
- **THEN** "Outline updates on the page" is unchecked and disabled; checking Track updates enables it, still unchecked

#### Scenario: Synced [unit]
- **WHEN** a `storage` event sets `au-devtools.updateOutline` to "false"
- **THEN** the other surface shows it unchecked and calls `enableUpdateHighlight(true, false)` while Track updates is on

### Requirement: Project root and stars survive a reload
After the inspected page navigates, every surface SHALL keep the last known origin while the page URL cannot be read and SHALL read it again every 200 ms for up to 2 s. Only a successful read SHALL change the origin whose project root and stars are used. Aurelia 1 and Aurelia 2.

#### Scenario: Read fails during the reload [unit]
- **GIVEN** the root `C:\dev\app` is saved for `http://localhost:5173` and `user-card` is starred
- **WHEN** the page navigates and the URL read fails twice before it answers `http://localhost:5173/`
- **THEN** the editor origin is never null, the root stays `C:\dev\app` and the Star button stays

#### Scenario: Navigation to another origin [unit]
- **WHEN** the page navigates and the URL read answers `http://localhost:4181/` after one failure
- **THEN** the root and stars of `http://localhost:4181` are used

#### Scenario: Open in editor after a reload [e2e]
- **WHEN** a root is set on the v2 dev-server fixture, the page is reloaded with the panel open and Open in editor runs for `user-card` and `app` (launch stubbed)
- **THEN** both launch URLs start with the saved root and no project-folder prompt is shown

### Requirement: Picker hidden in Settings
While the Settings page is open, the element picker button SHALL NOT be shown, in the panel and in the Elements pane.

#### Scenario: Settings open [unit]
- **WHEN** the user opens Settings
- **THEN** no picker button is rendered

### Requirement: Values a field refuses
The Timeline limit field SHALL show the limit in use after every change, also when the entered value was corrected to it, and emptying it SHALL change nothing. A URL template without `{path}` or `{relativePath}` SHALL show "The template needs {path} or {relativePath}" as an alert below the field, and the template before it stays in use.

#### Scenario: Corrected twice [unit]
- **WHEN** the user enters 9, then 7, then empties the field
- **THEN** the field shows 50 each time and the limit stays 50

#### Scenario: Invalid template [unit]
- **WHEN** the user enters `myeditor://open`
- **THEN** the alert is shown and no setting changes

### Requirement: Timeline buffer memory hint
The Timeline limit setting SHALL have the title "Each kept event uses memory in the page and in DevTools." and no extra hint line.

#### Scenario: Buffer title [unit]
- **WHEN** the panel's Settings page renders
- **THEN** the "Keep the last … Timeline events" label has that title

### Requirement: Exact Aurelia version when proven
When a listed URL or the page's Vite dev server names one version of the core package (`@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia`, `@aurelia/runtime`; Aurelia 1 `aurelia-framework`), its major equals the detected version and the proof belongs to the app ("Version proof belongs to the app"), the About line SHALL read "Aurelia <version> on this page" with a title naming the package and the URL, or "Installed: <package> <version>". Otherwise it SHALL read "Aurelia <n> on this page".

#### Scenario: CDN URL [unit]
- **WHEN** Aurelia 2 is detected and the app's frame lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs`
- **THEN** the footer reads "Aurelia 2.0.0-rc.2 on this page" and its title names `aurelia` and that URL

#### Scenario: Bundled app [unit]
- **WHEN** Aurelia 2 is detected and the only script is `/assets/index-4f2a.js`
- **THEN** the footer reads "Aurelia 2 on this page"

#### Scenario: Two copies [unit]
- **WHEN** DevTools lists `@aurelia/kernel` 2.0.0-rc.1 and 2.0.0-rc.2
- **THEN** no exact version is shown

#### Scenario: Major mismatch [unit]
- **WHEN** Aurelia 1 is detected and a URL names `aurelia@2.0.0-rc.2`
- **THEN** the footer reads "Aurelia 1 on this page"

### Requirement: Version proof belongs to the app
A script URL SHALL prove a version only when the app's own frame lists it (a `document.scripts` source or a resource-timing entry of that document). A source-mapped URL SHALL prove it only when the page has a single document and no frame is selected. The proof SHALL apply only when that frame holds exactly one app of that major. Otherwise only the major shows. Settings footer, Overview header and Plugins detail header follow this rule.

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the top frame holds a bundled Aurelia 2 app and an iframe loads `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs`
- **THEN** with the top frame inspected the footer reads "Aurelia 2 on this page", and with the iframe selected it reads "Aurelia 2.0.0-beta.25 on this page"

#### Scenario: Two apps in one frame [unit]
- **WHEN** one frame holds two Aurelia 2 apps and lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs`
- **THEN** the footer reads "Aurelia 2 on this page"

#### Scenario: Source map on a page with an iframe [unit]
- **WHEN** the only proof is `webpack:///node_modules/.pnpm/@aurelia+kernel@2.0.0/node_modules/@aurelia/kernel/dist/esm/index.mjs` and DevTools lists two documents
- **THEN** the footer reads "Aurelia 2 on this page"

### Requirement: Installed versions from a Vite dev server
When the inspected frame loaded a Vite dev client (`<base>/@vite/client`) or a pre-bundled dep (`<base>/node_modules/.vite/deps/`) from its own origin, DevTools SHALL ask `<base>/node_modules/<package>/package.json` for the Aurelia packages the dep files name, and for the core package when none does. Only JSON whose `name` is that package SHALL count; anything else SHALL leave the version unknown, without a message.

#### Scenario: Who asks, and how often [unit]
- **WHEN** Overview, Plugins and Settings read versions on that page
- **THEN** the extension page, not the inspected page, asks at most once per package, document and surface (panel, Elements pane)

#### Scenario: Dev server [e2e]
- **WHEN** a page with one app loads `/@vite/client` and `/node_modules/.vite/deps/aurelia_development.js`, and `/node_modules/aurelia/package.json` holds version 2.0.0
- **THEN** the footer reads "Aurelia 2.0.0 on this page" titled "Installed: aurelia 2.0.0", and the page has no resource entry for that request

#### Scenario: No Vite client [e2e]
- **WHEN** the same page loads neither
- **THEN** no package.json is asked for and the footer shows the major only

#### Scenario: Base path [unit]
- **WHEN** the client is `http://localhost:5199/shop/app/@vite/client`
- **THEN** `http://localhost:5199/shop/app/node_modules/<package>/package.json` is asked

#### Scenario: Missing package [unit]
- **WHEN** the server answers with its index.html, or with JSON of another name
- **THEN** that package stays unknown

#### Scenario: Other origin, two apps, iframe [unit]
- **WHEN** the client comes from another origin, or the frame holds two apps of the major, or only an iframe loaded it
- **THEN** nothing is asked for that frame

### Requirement: Shortcuts page heads its groups
The shortcuts page SHALL show the column names "Keys" and "Action" once, and the groups under headings.

#### Scenario: Column names [unit]
- **WHEN** the page of keyboard shortcuts renders
- **THEN** "Keys" and "Action" occur once as column names and every group has a heading

### Requirement: Vite is the default on its pages
While no editor was chosen, "Open with" SHALL be "Dev server (Vite)" on a page that a Vite dev server on `http://localhost` or `http://127.0.0.1` serves, and JetBrains IDEs on every other page. The default SHALL NOT be stored, and a saved project root alone SHALL NOT count as a choice. A chosen editor SHALL count on every page. The DevTools link handler SHALL use the same editor.

#### Scenario: Nothing chosen [unit]
- **WHEN** the page loads `/@vite/client` and nothing is stored
- **THEN** the select shows "Dev server (Vite)", without a port and the text on unsigned requests

#### Scenario: Chosen before [unit]
- **WHEN** VS Code is stored and the page comes from Vite
- **THEN** VS Code is used

#### Scenario: Only a project root [unit]
- **WHEN** a project root is saved on a Vite page and no editor was chosen
- **THEN** no editor is stored and the page keeps "Dev server (Vite)"

#### Scenario: Build [unit]
- **WHEN** the page is a build served by `vite preview`
- **THEN** the select shows JetBrains IDEs
