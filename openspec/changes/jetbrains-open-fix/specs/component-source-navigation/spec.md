## REMOVED Requirements

### Requirement: Missing file is named
**Reason**: WebStorm 2026.3 answers `/api/about` 2xx and `/api/file` 404 for every file because it no longer serves `/api/file` without the "IDE Remote Control" plugin, so "could not find" blamed the project root wrongly.
**Migration**: See "JetBrains link when the IDE has no open-file service" and "No open-file service and no link".

## ADDED Requirements

### Requirement: JetBrains link when the IDE has no open-file service
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404, and the file is inside the project root, Open in editor SHALL hand `jetbrains://<tool>/navigate/reference?project=<project folder name>&path=<relative path>:<line>:<column>` to the inspected-tab opener and announce that the file went to the IDE through a jetbrains:// link and that the "IDE Remote Control" plugin opens files directly. Tests SHALL stub `fetch` and the opener.

#### Scenario: WebStorm 2026.3 [unit]
- **GIVEN** the project root `C:/dev/WebstormProjects/AureliaDevTools`, `/api/about` answers 200 with `productName` "WebStorm" and `/api/file` answers 404
- **WHEN** Open in editor runs for `e2e/fixtures/aurelia-app/src/components/counter.ts`
- **THEN** the stubbed opener receives one `jetbrains://` link with `project=AureliaDevTools` and `path=e2e/fixtures/aurelia-app/src/components/counter.ts:` followed by the line and column, `window.open` is not called, and the message is "WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link. If it does not open, install the "IDE Remote Control" plugin in WebStorm (Settings > Plugins) and try again. The path is copied."

#### Scenario: Plugin installed [unit]
- **GIVEN** `/api/about` and `/api/file` both answer 200
- **WHEN** Open in editor runs
- **THEN** the opener is not called and the message starts with "Opened"

#### Scenario: Stub IDE without the service [e2e]
- **GIVEN** a stub server answers `/api/about` with 200 and `/api/file` with 404, and the panel's inspected-tab opener is a recording stub
- **WHEN** the user presses Open in editor for `user-card` on the v1 and on the v2 fixture
- **THEN** the stub recorded a `jetbrains://…/navigate/reference?project=…&path=…user-card…` link and the inspector shows the link message

### Requirement: No open-file service and no link
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404, and the file is outside the project root or the opener fails, the message SHALL say that the IDE has no open-file service for the browser, why the link was not used, and to install the "IDE Remote Control" plugin, and SHALL NOT say "could not find".

#### Scenario: Outside the root [unit]
- **GIVEN** `/api/about` answers 200 with "WebStorm", `/api/file` answers 404 and the file is `D:/lib/x.ts` outside the root
- **WHEN** Open in editor runs
- **THEN** the opener is not called and the message is "WebStorm has no open-file service for the browser, and D:/lib/x.ts is outside the project root, so the jetbrains:// link cannot open it. Install the "IDE Remote Control" plugin in WebStorm (Settings > Plugins) and try again. The path is copied."

#### Scenario: Opener fails [unit]
- **WHEN** the same answers come for a file inside the root and the opener returns false
- **THEN** the message is "WebStorm has no open-file service for the browser and the jetbrains:// link could not be opened. Install the "IDE Remote Control" plugin in WebStorm (Settings > Plugins) and try again. The path is copied."

## MODIFIED Requirements

### Requirement: JetBrains hint in Settings
With the JetBrains preset chosen, Settings SHALL show under the editor fields "Turn on "Allow unsigned requests" in the IDE's Settings (search for it). IDEs from 2026 also need the "IDE Remote Control" plugin to open files directly. Each running JetBrains IDE uses its own port from 63342."

#### Scenario: Hint [unit]
- **WHEN** the editor preset is JetBrains IDEs
- **THEN** the hint text is shown and it is not shown for VS Code
