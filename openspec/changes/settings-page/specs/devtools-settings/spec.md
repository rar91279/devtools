## REMOVED Requirements

### Requirement: Settings dialog from the gear
**Reason**: Settings becomes a page that replaces the content area, not a dialog over it (backlog round-7 #2).
**Migration**: See "Settings page from the gear" below; setting keys, pref keys and defaults are unchanged.

## ADDED Requirements

### Requirement: Settings page from the gear
A gear button labelled "Settings" with `aria-expanded` and `aria-controls` SHALL replace the content area below the header (tab bar and tab panels) with a Settings page, in the Aurelia panel and in the Elements pane. The page SHALL be a `region` labelled by its heading "Settings", start with a "Back" button (`aria-label` "Back to <tab name>"), and contain, in this order, the fieldsets "General" ("Follow Elements selection", "Highlight on hover", "Flash components on update", "Show Aurelia in the Performance panel"), "Theme" (Auto, Light, Dark), "Components tree", "Timeline" (panel only, buffer size), "Editor", "Keyboard shortcuts", and the About line with the link "All shortcuts and docs". Settings SHALL never be a tab: it is not in the tab list and arrow keys in the tab bar never reach it. Back, Escape and the gear SHALL close the page and show the tab that was open, with its selection, scroll position and expanded rows unchanged. Every change SHALL still apply at once through `onSettingChange`, with the existing setting keys, pref keys and defaults.

#### Scenario: Gear opens the page
- **WHEN** the user activates the Settings button in `panel.html`
- **THEN** the region "Settings" fills the content area, the tab list is hidden, the gear has `aria-expanded="true"`, focus is on the "Settings" heading and "Settings" is announced

#### Scenario: Escape closes and restores focus and state
- **GIVEN** the Components tab with `user-card` selected and its Lifecycle hooks section expanded
- **WHEN** the user opens Settings and presses Escape
- **THEN** the Components tab is shown with `user-card` still selected and the section still expanded, focus is on the Settings button and "Components" is announced

#### Scenario: Field link
- **WHEN** the user activates "Change buffer size" in the Timeline
- **THEN** the Settings page opens with focus on the buffer size field

#### Scenario: Elements pane
- **WHEN** the user activates the gear in the Elements pane
- **THEN** the same page is shown in one column, without the Timeline fieldset

#### Scenario: Polling stops while open [unit]
- **WHEN** Settings is open over the Store tab
- **THEN** the Store tab's polling is paused and resumes when Settings closes

### Requirement: Keyboard shortcuts section
The Settings page SHALL list every shortcut from `src/shared/shortcuts.ts` in a "Keyboard shortcuts" fieldset, one table per area (caption = area, columns "Keys" and "Action", keys in `<kbd>`). A unit test SHALL fail when an entry's keys or action are missing from the Antora `shortcuts.adoc`.

#### Scenario: Table lists the editor shortcut [unit]
- **WHEN** the Settings page is rendered
- **THEN** the "Inspector" table has a row "Alt+Shift+O" / "Open the component class in your editor"

### Requirement: Question mark opens the shortcuts
Pressing `?` (by `event.key`, without Ctrl, Alt or Meta) outside a text field SHALL open the Settings page with focus on the "Keyboard shortcuts" heading, on both surfaces.

#### Scenario: de-DE question mark [unit]
- **WHEN** a keydown with `key: '?'`, `shiftKey: true`, `code: 'Minus'` reaches the shell outside a text field
- **THEN** Settings opens at "Keyboard shortcuts"

#### Scenario: Typing in a filter [unit]
- **WHEN** the same key is pressed in the Components filter
- **THEN** the filter gets `?` and Settings stays closed
