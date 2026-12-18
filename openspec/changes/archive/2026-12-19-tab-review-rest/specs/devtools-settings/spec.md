## ADDED Requirements

### Requirement: Picker hidden in Settings
While the Settings page is open, the element picker button SHALL NOT be shown, in the panel and in the Elements pane.

#### Scenario: Settings open [unit]
- **WHEN** the user opens Settings
- **THEN** no picker button is rendered

## MODIFIED Requirements

### Requirement: Settings page groups
The Settings page SHALL contain, in order, the "Keyboard shortcuts" link, "Components" (Follow, Highlight on hover, then in the panel "Hide in the tree" and "Show hidden (cached) components"), "Recording" (Track updates, Outline updates, Performance panel, and in the panel the Timeline buffer and Record origins), "Privacy" (Hide values), "Editor" and the About line. No setting SHALL be added or removed.

#### Scenario: Group order in the panel
- **WHEN** the user opens Settings in the panel
- **THEN** the Keyboard shortcuts link comes first, then the groups Components, Recording, Privacy and Editor, then the About line
