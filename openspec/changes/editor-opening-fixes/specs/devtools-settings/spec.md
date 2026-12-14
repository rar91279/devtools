## ADDED Requirements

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
