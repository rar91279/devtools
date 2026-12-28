## ADDED Requirements

### Requirement: DevTools links through the Vite dev server
When the editor in use is "Dev server (Vite)", also as the default, a DevTools link SHALL be sent to `/__open-in-editor` of the page's Vite dev server as Open in editor does, without a project folder. When the page has no such server or the server does not take the file, the link SHALL be revealed in Sources.

#### Scenario: Nothing chosen on a Vite page [unit]
- **WHEN** nothing is stored, no project folder is known and Vite serves the page
- **THEN** the link is sent to the dev server and `openResource` is not called

#### Scenario: Not taken [unit]
- **WHEN** the dev server answers 404
- **THEN** `openResource` is called once

## MODIFIED Requirements

### Requirement: Links the editor cannot open go to Sources
The handler SHALL reveal the link in Sources with `chrome.devtools.panels.openResource(url, line - 1, column - 1)` and read its callback status when Open in editor is not set up (no project folder, which Vite does not need, or no valid URL template), when the URL is compiled code (`.js`, `.mjs`, `.cjs`) without a source map, when the URL belongs to another origin or another scheme, or when the file is outside the project folder. It SHALL NOT log to the page console or show any message for these cases.

#### Scenario: No project folder [unit]
- **WHEN** the editor is not "Dev server (Vite)", no root is saved and none is detected
- **THEN** `openResource` is called with the clicked URL and 0-based line, and no editor URL is opened

#### Scenario: Compiled code without a map [unit]
- **WHEN** the handler gets `http://localhost:4173/vendor.js` and the locator reports no source map
- **THEN** `openResource` is called for that URL

#### Scenario: Other origin [unit]
- **WHEN** the inspected page is `http://localhost:4173` and the handler gets `https://cdn.example.com/lib.css`
- **THEN** `openResource` is called and no editor URL is opened

#### Scenario: Outside the project folder [unit]
- **WHEN** the resolved path leaves the project folder
- **THEN** `openResource` is called

#### Scenario: Fallback does not loop [unit]
- **WHEN** the handler falls back to Sources
- **THEN** it calls `openResource` once and is not called again by that call
