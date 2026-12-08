## ADDED Requirements

### Requirement: Project root from the dev server
For a local origin (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`) the debug host SHALL read `/.well-known/appspecific/com.chrome.devtools.json` once per origin and page load (on attach, navigation and frame change) and accept `workspace.root` only when it is an absolute folder path of at most 1,024 characters without `.`/`..` segments, not a drive root, `/` or a UNC path, from a file of at most 16 KB. Other origins SHALL never be fetched.

#### Scenario: Invalid roots ignored [unit]
- **WHEN** the JSON has `root` `C:\`, `/`, `relative/path`, `C:\dev\..\x`, `\\server\share` or a 2,000-character string
- **THEN** no root is detected

#### Scenario: Remote origin not fetched [unit]
- **WHEN** the inspected origin is `https://example.com`
- **THEN** `fetchText` is not called

### Requirement: Open in editor uses the detected root
Open in editor SHALL use the saved project root, else the root detected from the dev server, and SHALL NOT save the detected one on its own. An open through the detected root SHALL announce "Opened <path>:<line> in <editor> (project folder from your dev server)".

#### Scenario: Detected root opens the file [e2e]
- **GIVEN** no saved project root and a Custom URL template pointing at a local test server
- **WHEN** the user picks Open in editor on `user-card` on the v2 fixture in real DevTools
- **THEN** the requested `{path}` is the fixture folder followed by `src/components/user-card.ts`, the announcement ends with "(project folder from your dev server)" and the stored root stays empty

#### Scenario: Aurelia 1 detected root [e2e]
- **WHEN** the same is done for the `message-log` subscriber on the v1 fixture
- **THEN** the `{path}` is the v1 fixture folder followed by `src/components/message-log.js`

#### Scenario: Saved root wins [unit]
- **WHEN** a root is saved and a different one is detected
- **THEN** the editor URL uses the saved root

### Requirement: Editor messages name a next step
Open in editor SHALL use these texts: no root "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json."; not found "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build.".

#### Scenario: No root and nothing detected [unit]
- **WHEN** the root is empty and no root is detected
- **THEN** the action stays enabled with the no-root title, and activating it opens Settings at the Project root field

### Requirement: Editor messages for files and source maps
Open in editor SHALL use these texts: several matches "Several files are named <name>. Pick one:" with the files as choices; no map "No source map for <script file>. Turn on source maps in your build to open the original file."; outside root "The file <path> is outside the project folder <root>. Check the project root in Settings.".

#### Scenario: File outside the project folder
- **WHEN** the original file `C:/other/app.ts` is outside the project root `C:/work/app`
- **THEN** the message reads "The file C:/other/app.ts is outside the project folder C:/work/app. Check the project root in Settings."
