## MODIFIED Requirements

### Requirement: Settings page groups
The Settings page SHALL contain, in order, the "Keyboard shortcuts" link, "Components" (Follow, Highlight on hover, then in the panel "Hide in the tree" and "Show hidden (cached) components", then Track updates and Outline updates), "Recording" (Performance panel, and in the panel the Timeline buffer and Record where they come from), "Privacy" (Hide values, then "Let AI agents change the app"), "Editor" and the About line.

#### Scenario: Group order in the panel
- **WHEN** the user opens Settings in the panel
- **THEN** the Keyboard shortcuts link comes first, then the groups Components, Recording, Privacy and Editor, then the About line

#### Scenario: Track updates under Components [unit]
- **WHEN** the Settings page renders
- **THEN** Track updates and Outline updates are inside the Components group and Recording starts with the Performance panel setting
