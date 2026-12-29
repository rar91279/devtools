## ADDED Requirements

### Requirement: Vite is the default on its pages
While no editor was chosen, "Open with" SHALL be "Dev server (Vite)" on a page that a Vite dev server on `http://localhost` or `http://127.0.0.1` serves, and JetBrains IDEs on every other page. The default SHALL NOT be stored, and a saved project root alone SHALL NOT count as a choice. A chosen editor SHALL count on every page. The DevTools link handler SHALL use the same editor.

#### Scenario: Nothing chosen [unit]
- **WHEN** the page loads `/@vite/client` and nothing is stored
- **THEN** the select shows "Dev server (Vite)", without a port and the text on unsigned requests

#### Scenario: Chosen before [unit]
- **WHEN** VS Code is stored and the page comes from Vite
- **THEN** VS Code is used

#### Scenario: Only a project root [unit]
- **WHEN** a project root is saved on a Vite page and no editor was chosen
- **THEN** no editor is stored and the page keeps "Dev server (Vite)"

#### Scenario: Build [unit]
- **WHEN** the page is a build served by `vite preview`
- **THEN** the select shows JetBrains IDEs

## MODIFIED Requirements

### Requirement: Editor settings
The Settings page of both surfaces SHALL show, before the Keyboard shortcuts button, a fieldset "Editor" containing a text field "Project root" (placeholder `C:\dev\my-app`), a select "Open with" (JetBrains IDEs, VS Code, Cursor, Windsurf, Zed, Dev server (Vite), Custom URL), a text field "URL template" shown only for Custom URL, and the hint the preset needs (see "Editor hints per preset").

#### Scenario: Custom template field [unit]
- **WHEN** the user selects "Custom URL"
- **THEN** the "URL template" field is shown and focused, and it is hidden again for VS Code

#### Scenario: Default [unit]
- **WHEN** nothing is stored and no Vite dev server serves the page
- **THEN** the project root is empty and "Open with" is JetBrains IDEs

#### Scenario: Cursor [unit]
- **WHEN** "Cursor" is chosen and Open in editor runs for line 23 of a file
- **THEN** the link starts with `cursor://file/` and ends with the path, line and column
