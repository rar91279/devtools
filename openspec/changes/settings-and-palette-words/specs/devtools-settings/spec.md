## MODIFIED Requirements

### Requirement: Settings page groups
The Settings page SHALL contain, in order, the "Keyboard shortcuts" link, "Components" (Follow, Highlight on hover, then in the panel "Hide in the tree" and "Show hidden (cached) components", then Track updates and Outline updates), "Recording" (Performance panel, and in the panel the Timeline buffer and Record origins), "Privacy" (Hide values), "Editor" and the About line. No setting SHALL be added or removed.

#### Scenario: Group order in the panel
- **WHEN** the user opens Settings in the panel
- **THEN** the Keyboard shortcuts link comes first, then the groups Components, Recording, Privacy and Editor, then the About line

#### Scenario: Track updates under Components [unit]
- **WHEN** the Settings page renders
- **THEN** Track updates and Outline updates are inside the Components group and Recording starts with the Performance panel setting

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

## ADDED Requirements

### Requirement: Timeline buffer memory hint
The Timeline buffer setting SHALL have the title "Each kept event uses memory in the page and in DevTools." and no extra hint line.

#### Scenario: Buffer title [unit]
- **WHEN** the panel's Settings page renders
- **THEN** the "Keep the last … Timeline events" label has that title
