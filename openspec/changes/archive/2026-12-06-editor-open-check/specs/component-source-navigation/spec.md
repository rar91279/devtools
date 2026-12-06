## ADDED Requirements

### Requirement: Editor answer is checked
For http(s) editor URLs the extension SHALL send the request without a referrer and without credentials, read the status and report "Opened <file>:<line> in <IDE>" only for a 2xx answer.

#### Scenario: Refused [unit]
- **WHEN** the IDE answers 404 to the file request
- **THEN** no message starts with "Opened" and the path `C:/dev/app/src/user-card.ts:12:3` is copied

#### Scenario: No referrer [unit]
- **WHEN** Open in editor runs with the JetBrains preset
- **THEN** the fetch has `referrerPolicy: 'no-referrer'` and `credentials: 'omit'`

### Requirement: JetBrains refusal names the setting
When a JetBrains IDE refuses the request the message SHALL read "<IDE> did not open the file. In <IDE> open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied.", with `<IDE>` from `/api/about` `productName`.

#### Scenario: WebStorm [unit]
- **GIVEN** `/api/about` answers `productName` "WebStorm"
- **WHEN** the file request answers 404
- **THEN** the message is "WebStorm did not open the file. In WebStorm open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied."

#### Scenario: Stub IDE [e2e]
- **GIVEN** a local stub server on a test port answers `/api/about` with `productName` "WebStorm" and 404 on `/api/file`
- **WHEN** the user presses Open in editor with the template pointing at that port
- **THEN** the inspector shows the WebStorm refusal message

### Requirement: No IDE answer
When the JetBrains request gets no answer within 3 s the message SHALL read "No JetBrains IDE answers on port <port>. Start the IDE, or change the port in the URL in Settings. The path is copied." followed by "<IDE> answers on port <p>." for each other port from 63342 to 63352 whose `/api/about` answers.

#### Scenario: RustRover on the next port [unit]
- **GIVEN** nothing answers on 63342 and RustRover answers `/api/about` on 63343
- **WHEN** Open in editor runs
- **THEN** the message ends with "RustRover answers on port 63343."

### Requirement: JetBrains hint in Settings
With the JetBrains preset chosen, Settings SHALL show under the editor fields "Turn on "Allow unsigned requests" in the IDE's Settings (search for it). Each running JetBrains IDE uses its own port from 63342."

#### Scenario: Hint [unit]
- **WHEN** the editor preset is JetBrains IDEs
- **THEN** the hint text is shown and it is not shown for VS Code

## MODIFIED Requirements

### Requirement: Opening and feedback
An `http(s)` editor URL SHALL be requested with `fetch` (see "Editor answer is checked") and any other scheme opened with `window.open`; when the file is not opened, the absolute path SHALL be copied to the clipboard and the message SHALL say why, ending with "The path is copied." (left out when copying fails). Every outcome SHALL be announced with the texts in the scenarios.

#### Scenario: Opened [unit]
- **WHEN** the URL for `src/components/user-card.ts` line 12 is opened with the VS Code preset
- **THEN** "Opened src/components/user-card.ts:12 in VS Code" is announced

#### Scenario: Clipboard fallback [unit]
- **WHEN** the VS Code URL cannot be opened
- **THEN** `<absolute path>:12:1` is copied and "Your editor did not answer. The path is copied." is announced

#### Scenario: Code not found [unit]
- **WHEN** no script contains the function text and the name fallback finds nothing
- **THEN** "Could not find this code in the page's scripts." is shown

#### Scenario: Index map [unit]
- **WHEN** the map has `sections`
- **THEN** "Unsupported source map (index map)" is shown

#### Scenario: Missing map [unit]
- **WHEN** the script holding the function has no `sourceMappingURL`
- **THEN** "No source map for <script file>. Ship source maps to open the original file." is shown and nothing is opened

