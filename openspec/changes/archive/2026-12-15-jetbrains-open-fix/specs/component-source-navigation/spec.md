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
- **THEN** the stubbed opener receives one `jetbrains://web-storm/navigate/reference` link (the tag `idea` for IntelliJ IDEA and unknown IDEs) with `project=AureliaDevTools` and `path=e2e/fixtures/aurelia-app/src/components/counter.ts:` followed by the 0-based line and column, `window.open` is not called, and the message is "WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link. If it does not open, install the "IDE Remote Control" plugin in WebStorm (Settings > Plugins) and try again. The path is copied."

#### Scenario: Plugin installed [unit]
- **GIVEN** `/api/about` and `/api/file` both answer 200
- **WHEN** Open in editor runs
- **THEN** the opener is not called and the message starts with "Opened"

#### Scenario: Stub IDE without the service [e2e]
- **GIVEN** a stub server answers `/api/about` with 200 and `/api/file` with 404, and the panel's inspected-tab opener is a recording stub
- **WHEN** the user presses Open in editor for `counter` on the v1 fixture and for `user-card` on the v2 fixture
- **THEN** the stub recorded one `jetbrains://web-storm/navigate/reference?project=fixture&path=src/components/<name>.<js|ts>:<line>:<column>` link for the inspected tab, `window.open` was not called and the inspector announces the link message

### Requirement: No open-file service and no link
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404 and the opener fails, the message SHALL say that the IDE has no open-file service for the browser, that the link could not be opened, and to install the "IDE Remote Control" plugin, and SHALL NOT say "could not find". A file outside the project root never reaches the IDE: the existing outside-the-project-folder message is shown before any request.

#### Scenario: Outside the root [unit]
- **GIVEN** the file is `C:/other/b.ts` outside the root `C:/dev/app`
- **WHEN** Open in editor runs
- **THEN** nothing is fetched, the opener is not called and the message is "The file C:/other/b.ts is outside the project folder C:/dev/app. Check the project root in Settings."

#### Scenario: Opener fails [unit]
- **WHEN** the same answers come for a file inside the root and the opener returns false
- **THEN** the message is "WebStorm has no open-file service for the browser and the jetbrains:// link could not be opened. Install the "IDE Remote Control" plugin in WebStorm (Settings > Plugins) and try again. The path is copied."

## MODIFIED Requirements

### Requirement: JetBrains hint in Settings
With the JetBrains preset chosen, Settings SHALL show under the editor fields "Turn on "Allow unsigned requests" in the IDE's Settings (search for it). IDEs from 2026 also need the "IDE Remote Control" plugin to open files directly. Each running JetBrains IDE uses its own port from 63342."

#### Scenario: Hint [unit]
- **WHEN** the editor preset is JetBrains IDEs
- **THEN** the hint text is shown and it is not shown for VS Code
