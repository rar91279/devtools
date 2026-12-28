# devtools-link-handling Specification

## Purpose

Lets the user open the source links DevTools itself draws (Console, Network, Performance) in the editor from Settings > Editor, through one `setOpenResourceHandler` registration per DevTools window, with Sources as the fallback.

## Requirements

### Requirement: One open-resource handler per DevTools window
The devtools page SHALL register exactly one handler with `chrome.devtools.panels.setOpenResourceHandler` when it loads, when the API exists. The Aurelia panel and the Elements pane SHALL NOT call `setOpenResourceHandler`. The extension SHALL NOT pass the `urlScheme` argument and SHALL request no new permission for it.

#### Scenario: Registered once at startup [unit]
- **WHEN** `devtools.ts` loads with a `chrome.devtools.panels` mock
- **THEN** `setOpenResourceHandler` is called once with a function and no second argument

#### Scenario: Older Chrome without the API [unit]
- **WHEN** `chrome.devtools.panels.setOpenResourceHandler` is undefined
- **THEN** the devtools page loads without an error

#### Scenario: Surfaces do not register [unit]
- **WHEN** the panel and the Elements pane boot with the `chrome.*` mock
- **THEN** `setOpenResourceHandler` is never called

### Requirement: DevTools links open the project file in the editor
When the user has chosen AureliaDevTools under DevTools Settings > Preferences > Extensions > "Link handling", a clicked DevTools source link SHALL open in the editor from Settings > Editor when it resolves to a file inside the effective project folder (saved root, else the detected dev-server root). Line and column SHALL be 1-based and default to 1 when missing.

#### Scenario: Missing line and column [unit]
- **WHEN** the handler gets a resource with `lineNumber` and `columnNumber` undefined
- **THEN** line 1 and column 1 are used

#### Scenario: Detected root without a saved root [unit]
- **WHEN** no project root is saved and the local dev server publishes `workspace.root`
- **THEN** the editor URL is built from that root, and `com.chrome.devtools.json` is fetched at most once per origin until the next navigation

### Requirement: Link URLs resolve to project files
A page script with a source map SHALL open at the mapped original position. A source-map original, another file of the inspected page's origin, or a `webpack://` URL SHALL open as the project path of its URL at the given line and column.

#### Scenario: Console stack frame opens in the editor [e2e]
- **WHEN** the JetBrains preset and the fixture root are set, AureliaDevTools is the link handler, and the "Open using AureliaDevTools" action of a Console link to the broken widget error is run
- **THEN** a request to `http://localhost:63342/api/file/` for a path ending in `src/components/broken-widget.ts` with the error's line is made

#### Scenario: Bundle position is mapped [unit]
- **WHEN** the handler gets `assets/index-a1b2.js` line 1 column 500 and the locator maps it to `src/app.ts:12:3`
- **THEN** the editor URL ends in `src/app.ts:12:3`

#### Scenario: Original URL is used as the project path [unit]
- **WHEN** the handler gets `http://localhost:4173/src/components/user-card.ts` line 12 and the locator finds no map for it
- **THEN** the editor URL ends in `src/components/user-card.ts:12:1`

#### Scenario: webpack original on Aurelia 1 [unit]
- **WHEN** the handler gets `webpack:///./src/components/message-log.js` line 8 column 3
- **THEN** the editor URL ends in `src/components/message-log.js:8:3`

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

### Requirement: Editor URLs open without a page gesture
The handler SHALL open `http(s)` editor URLs with a `no-cors` fetch and other schemes through the same custom-scheme opener as Open in editor (`component-source-navigation`), which needs no user gesture and no new permission, keeps the inspected page and leaves no blank tab. Both paths SHALL use the same `editorUrl` as Open in editor.

#### Scenario: JetBrains preset [unit]
- **WHEN** the preset is JetBrains IDEs
- **THEN** one `fetch` with `mode: 'no-cors'` is made to the editor URL

#### Scenario: VS Code preset [unit]
- **WHEN** the preset is VS Code
- **THEN** the `vscode://file/…` URL is handed to the custom-scheme opener once

### Requirement: DevTools links use the JetBrains link when the IDE has no open-file service
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404, the DevTools link handler SHALL hand `jetbrains://<tool>/navigate/reference?project=<project folder name>&path=<relative path>:<line>:<column>` to the inspected-tab opener and report the link as opened in the editor. When the opener fails, it SHALL reveal the link in Sources. Tests SHALL stub `fetch` and the opener.

#### Scenario: WebStorm 2026.3 without the plugin [unit]
- **WHEN** the stubbed IDE answers `/api/about` 200 with WebStorm and `/api/file` 404, and the handler gets `http://localhost:4173/src/main.ts` line 5 column 2
- **THEN** the opener receives `jetbrains://web-storm/navigate/reference?project=app&path=src/main.ts:4:1` once and `openResource` is not called

#### Scenario: Link cannot be handed over [unit]
- **WHEN** the IDE has no open-file service and the opener fails
- **THEN** `openResource` is called once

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

### Requirement: DevTools links through the Vite dev server
When the editor in use is "Dev server (Vite)", also as the default, a DevTools link SHALL be sent to `/__open-in-editor` of the page's Vite dev server as Open in editor does, without a project folder. When the page has no such server or the server does not take the file, the link SHALL be revealed in Sources.

#### Scenario: Nothing chosen on a Vite page [unit]
- **WHEN** nothing is stored, no project folder is known and Vite serves the page
- **THEN** the link is sent to the dev server and `openResource` is not called

#### Scenario: Not taken [unit]
- **WHEN** the dev server answers 404
- **THEN** `openResource` is called once
