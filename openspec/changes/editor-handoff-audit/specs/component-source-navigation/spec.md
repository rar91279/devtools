## MODIFIED Requirements

### Requirement: Opening and feedback
An `http(s)` editor URL SHALL be requested with `fetch` ("Editor answer is checked"), any other scheme handed to the custom-scheme opener. When the file is not opened, the absolute path SHALL be copied and the message SHALL say why, ending with "The path is copied." (left out when copying fails). A custom-scheme open SHALL be announced as sent, not opened: Chrome does not report whether an app took the link.

#### Scenario: Opened [unit]
- **WHEN** the URL for `src/components/user-card.ts` line 12 is opened with the VS Code preset
- **THEN** "Sent src/components/user-card.ts:12 to VS Code. If nothing opens, check that VS Code is installed." is announced

#### Scenario: Clipboard fallback [unit]
- **WHEN** the VS Code URL cannot be opened
- **THEN** `<absolute path>:12:1` is copied and "Your editor did not answer. The path is copied." is announced

#### Scenario: Code not found [unit]
- **WHEN** no script contains the function text and the name fallback finds nothing
- **THEN** "Could not find this code in the page's scripts." is shown

#### Scenario: Index map [unit]
- **WHEN** the map has `sections` and a section's `url` cannot be loaded
- **THEN** "Unsupported source map (index map)" is shown

#### Scenario: Missing map [unit]
- **WHEN** the script holding the function has neither a `sourceMappingURL` comment nor a `SourceMap` header
- **THEN** "No source map for <script file>. Turn on source maps in your build to open the original file." is shown and nothing is opened

#### Scenario: JetBrains confirmed [unit]
- **WHEN** the JetBrains preset's `/api/file` answers 200 for `src/components/user-card.ts` line 12
- **THEN** "Opened src/components/user-card.ts:12 in WebStorm" is announced

### Requirement: Custom-scheme editor links open through the inspected tab
Open in editor on every surface SHALL hand a link that is not `http(s)` to one shared custom-scheme opener, the inspected-tab update, that SHALL NOT change the page URL, leave a new tab behind or call `window.open`. A page's `beforeunload` guard runs first; this limit is recorded in the `editor-handoff-audit` design Results. Tests SHALL stub the opener, or run headless and dismiss the guard's dialog.

#### Scenario: No window.open [unit]
- **GIVEN** the Zed preset and a project root
- **WHEN** Open in editor runs for `user-card` and then for a second component
- **THEN** the stubbed custom-scheme opener receives two `zed://file/…` links, one per component, and `window.open` is never called

#### Scenario: VS Code the same way [unit]
- **WHEN** Open in editor runs with the VS Code preset
- **THEN** the opener receives a `vscode://file/…` link and `window.open` is never called

#### Scenario: Two opens in real DevTools [e2e]
- **GIVEN** the panel's custom-scheme opener is replaced by a recording stub and the Editor select is set to "Zed" through a real `change` event
- **WHEN** the user presses Open in editor for the first `user-card`, then selects the second component and presses Open in editor again
- **THEN** the stub recorded two `zed://file/…` links, the browser context has the same number of pages as before, and the inspector announces "Sent … to Zed" both times

#### Scenario: Page with a Leave site guard [e2e]
- **GIVEN** a fixture page with a `beforeunload` handler that calls `preventDefault`, one click on the page, the VS Code preset and the real (not stubbed) opener in headless Chrome
- **WHEN** the user presses Open in editor for `counter` on the v1 fixture and for `user-card` on the v2 fixture, once normally and once while the page is paused at a breakpoint and then resumed, and a DevTools link to an original file is opened with Link handling set to AureliaDevTools, and each dialog is dismissed
- **THEN** one `beforeunload` dialog is shown and the guard is called once, the page URL is unchanged, the browser context has the same number of pages 2 s later and the inspector announces "Sent … to VS Code"

### Requirement: JetBrains link when the IDE has no open-file service
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404, for a file inside the project root, Open in editor SHALL hand `jetbrains://<tool>/navigate/reference?project=<project folder name>&path=<relative path>:<line>:<column>` to the custom-scheme opener and announce it with the project name and both causes if it does not open (project root, or the "IDE Remote Control" plugin on 2026 IDEs).

#### Scenario: WebStorm 2026.3 [unit]
- **GIVEN** the project root `C:/dev/app`, `/api/about` answers 200 with `productName` "WebStorm" and `/api/file` answers 404
- **WHEN** Open in editor runs for `src/a.ts` line 12, column 3
- **THEN** the stubbed opener receives one `jetbrains://web-storm/navigate/reference?project=app&path=src/a.ts:11:2` link (the tag `idea` for IntelliJ IDEA and unknown IDEs), `window.open` is not called, and the message is "WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link for the project "app". If it does not open, set the project root in Settings to the folder WebStorm has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied."

#### Scenario: Plugin installed [unit]
- **GIVEN** `/api/about` and `/api/file` both answer 200
- **WHEN** Open in editor runs
- **THEN** the opener is not called and the message starts with "Opened"

#### Scenario: Stub IDE without the service [e2e]
- **GIVEN** a stub server answers `/api/about` with 200 and `/api/file` with 404, and the panel's custom-scheme opener is a recording stub
- **WHEN** the user presses Open in editor for `counter` on the v1 fixture and for `user-card` on the v2 fixture
- **THEN** the stub recorded one `jetbrains://web-storm/navigate/reference?project=fixture&path=src/components/<name>.<js|ts>:<line>:<column>` link, `window.open` was not called and the inspector announces the link message naming the project "fixture"

#### Scenario: Detected dev-server root [unit]
- **GIVEN** no saved root and the detected root `C:/dev/WebstormProjects/AureliaDevTools/e2e/fixtures/aurelia-app`
- **WHEN** the IDE has no open-file service and the link cannot be handed over
- **THEN** the opener received `project=aurelia-app` and the message names the project "aurelia-app" and tells to set the project root to the folder the IDE has open

### Requirement: No open-file service and no link
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404 and the opener fails, the message SHALL say that the IDE has no open-file service for the browser, that the link for the named project could not be opened, and name both causes (project root, "IDE Remote Control" plugin on 2026 IDEs), and SHALL NOT say "could not find". A file outside the project root never reaches the IDE: the existing outside-the-project-folder message is shown before any request.

#### Scenario: Outside the root [unit]
- **GIVEN** the file is `C:/other/b.ts` outside the root `C:/dev/app`
- **WHEN** Open in editor runs
- **THEN** nothing is fetched, the opener is not called and the message is "The file C:/other/b.ts is outside the project folder C:/dev/app. Check the project root in Settings."

#### Scenario: Opener fails [unit]
- **WHEN** `/api/about` answers 200 without a product name, `/api/file` answers 403 for a file inside the root `C:/dev/WebstormProjects/AureliaDevTools/e2e/fixtures/aurelia-app` and the opener returns false
- **THEN** the message is "Your JetBrains IDE has no open-file service for the browser and the jetbrains:// link for the project "aurelia-app" could not be opened. Set the project root in Settings to the folder your JetBrains IDE has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied."
