## ADDED Requirements

### Requirement: First-run hint
While it shows at least one app, the Overview tab SHALL show one line above the sections, "<picker key> picks a component. <palette key> finds any tab or component.", with the shortcut list's keys ("Alt+P"; "Ctrl+K", "Cmd+K" on macOS) and a "Dismiss" button ("Dismiss the hint"). Once the panel's picker starts, the palette opens or Dismiss is pressed, the line SHALL go for good, remembered in the preferences storage, with no setting.

#### Scenario: First open [unit]
- **WHEN** the Overview tab shows an app with no hint preference stored
- **THEN** it shows "Alt+P picks a component. Ctrl+K finds any tab or component." with "Dismiss the hint"

#### Scenario: Picker used [unit]
- **WHEN** the user starts the picker from the panel
- **THEN** the hint is gone and `au-devtools.panel.first-run-hint` is `false`

#### Scenario: Palette used [unit]
- **WHEN** the user opens the command palette with Ctrl+K
- **THEN** the hint is gone and stays gone in a new panel

#### Scenario: Dismiss [unit]
- **WHEN** the user activates "Dismiss the hint"
- **THEN** the hint is gone and stays gone in a new panel

#### Scenario: Real panel [e2e]
- **WHEN** a fresh profile opens the panel on the v2 fixture and presses Ctrl+K, closes the palette and reopens DevTools
- **THEN** the hint shows first and is gone after the palette was opened
