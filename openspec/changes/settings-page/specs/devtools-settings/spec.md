## REMOVED Requirements

### Requirement: Settings dialog from the gear
**Reason**: Settings becomes a page that replaces the content area, not a dialog over it (backlog round-7 #2).
**Migration**: See "Settings page from the gear" below; setting keys, pref keys and defaults are unchanged.

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: About line in the settings
The Settings page SHALL end with a muted `.settings-about` line showing "Aurelia DevTools <version>" from `chrome.runtime.getManifest().version` (read by the debug host, empty when the extension context is gone) and, once Aurelia is detected, "Aurelia <n> on this page". It SHALL end with the link "All shortcuts and docs" to the user guide's Keyboard shortcuts section, opened in a new tab.

#### Scenario: Versions shown [unit]
- **WHEN** the manifest version is 2.0.0, Aurelia 2 is detected and the page is open
- **THEN** its last element reads "Aurelia DevTools 2.0.0" and "Aurelia 2 on this page" and links "All shortcuts and docs"

#### Scenario: Nothing detected [unit]
- **WHEN** no Aurelia version is detected
- **THEN** the line shows only "Aurelia DevTools 2.0.0"
