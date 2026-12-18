## ADDED Requirements

### Requirement: Picker hidden in Settings
While the Settings page is open, the element picker button SHALL NOT be shown.

#### Scenario: Settings open [unit]
- **WHEN** the user opens Settings
- **THEN** no picker button is rendered

## MODIFIED Requirements

### Requirement: Settings page groups
The Settings page SHALL contain, in order, the "Keyboard shortcuts" link, "Components" (selection and hover settings, then the tree hide options in the panel, then "Show hidden (cached) components" after them), "Recording" (Track updates, Outline updates, "Keep the last [500] Timeline events" in the panel, Record origins), "Privacy" (Hide values), "Editor" and the About line. No setting SHALL be added or removed.

#### Scenario: Group order in the panel
- **WHEN** the user opens Settings in the panel
- **THEN** the Keyboard shortcuts link comes first, then the groups Components, Recording, Privacy and Editor, then the About line
