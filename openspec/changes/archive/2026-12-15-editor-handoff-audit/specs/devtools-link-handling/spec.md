## MODIFIED Requirements

### Requirement: Editor URLs open without a page gesture
The handler SHALL open `http(s)` editor URLs with a `no-cors` fetch and other schemes through the same custom-scheme opener as Open in editor (`component-source-navigation`), which needs no user gesture and no new permission, keeps the inspected page and leaves no blank tab. Both paths SHALL use the same `editorUrl` as Open in editor.

#### Scenario: JetBrains preset [unit]
- **WHEN** the preset is JetBrains IDEs
- **THEN** one `fetch` with `mode: 'no-cors'` is made to the editor URL

#### Scenario: VS Code preset [unit]
- **WHEN** the preset is VS Code
- **THEN** the `vscode://file/…` URL is handed to the custom-scheme opener once

## ADDED Requirements

### Requirement: No JetBrains port scan for DevTools links
When the JetBrains IDE on the configured port does not answer, the DevTools link handler SHALL reveal the link in Sources without asking other JetBrains ports; only Open in editor scans them for its message.

#### Scenario: IDE closed [unit]
- **GIVEN** the JetBrains preset and no answer on 63342
- **WHEN** the handler gets a project file link
- **THEN** requests go only to port 63342 (the file and its `/api/about`, none to 63343 to 63352) and `openResource` is called once

#### Scenario: Open in editor still names other IDEs [unit]
- **GIVEN** the chosen port 63343 does not answer and RustRover answers `/api/about` on 63344
- **WHEN** Open in editor runs
- **THEN** port 63343 is asked once and the message ends with " RustRover answers on port 63344."
