## MODIFIED Requirements

### Requirement: Editor settings
The Settings page of both surfaces SHALL show, before the Keyboard shortcuts button, a fieldset "Editor" containing a text field "Project root" (placeholder `C:\dev\my-app`), a select "Open with" (JetBrains IDEs, VS Code, Cursor, Windsurf, Zed, Custom URL), a text field "URL template" shown only for Custom URL, and the hint the preset needs (see "Editor hints per preset").

#### Scenario: Custom template field [unit]
- **WHEN** the user selects "Custom URL"
- **THEN** the "URL template" field is shown and focused, and it is hidden again for VS Code

#### Scenario: Default [unit]
- **WHEN** nothing is stored
- **THEN** the project root is empty and "Open with" is JetBrains IDEs

#### Scenario: Cursor [unit]
- **WHEN** "Cursor" is chosen and Open in editor runs for line 23 of a file
- **THEN** the link starts with `cursor://file/` and ends with the path, line and column
