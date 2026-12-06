## ADDED Requirements

### Requirement: Editor settings
The Settings dialog of both surfaces SHALL end, before the About line, with a fieldset "Editor" containing a text field "Project root" (placeholder `C:\dev\my-app`), a select "Open with" (JetBrains IDEs, VS Code, Custom URL), a text field "URL template" shown only for Custom URL, and a hint below them.

#### Scenario: Custom template field [unit]
- **WHEN** the user selects "Custom URL"
- **THEN** the "URL template" field is shown and focused, and it is hidden again for VS Code

#### Scenario: Default [unit]
- **WHEN** nothing is stored
- **THEN** the project root is empty and "Open with" is JetBrains IDEs

### Requirement: Editor settings hint
The Editor group's `.setting-hint` SHALL read "Placeholders: {path}, {relativePath}, {line}, {column}". With JetBrains IDEs selected it SHALL add 'Needs the IDE built-in server with Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests" on.'.

#### Scenario: JetBrains hint [unit]
- **WHEN** "Open with" is JetBrains IDEs
- **THEN** the hint names the placeholders and the "Allow unsigned requests" setting, and the JetBrains sentence is gone for Custom URL

### Requirement: Editor settings persistence
The editor settings SHALL be stored as `au-devtools.editor` (`{ root, preset, template }`), applied at once, and synced between the panel and the sidebar through the `storage` event. A Custom URL without `{path}` or `{relativePath}` SHALL set `aria-invalid` on the field with the title "The template needs {path} or {relativePath}" and SHALL NOT be stored.

#### Scenario: Sync between surfaces
- **WHEN** the project root is set in the panel's settings
- **THEN** the sidebar's settings show the same root without reopening DevTools

#### Scenario: Invalid template [unit]
- **WHEN** the user enters `myeditor://open` as the template
- **THEN** the field is invalid with that title and the stored value is unchanged
