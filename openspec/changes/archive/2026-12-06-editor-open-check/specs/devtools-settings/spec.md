## MODIFIED Requirements

### Requirement: Editor hints per preset
The Editor group SHALL show the line "Placeholders: {path}, {relativePath}, {line}, {column}" only when "Open with" is Custom URL. With JetBrains IDEs selected it SHALL show 'Turn on "Allow unsigned requests" in the IDE's Settings (search for it). Each running JetBrains IDE uses its own port from 63342.'. The Link handling sentence SHALL not be shown in Settings.

#### Scenario: Preset hints [unit]
- **WHEN** "Open with" is VS Code, then Custom URL
- **THEN** no placeholder line is shown for VS Code, and it is shown for Custom URL

