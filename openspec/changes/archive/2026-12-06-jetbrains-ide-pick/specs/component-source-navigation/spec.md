## ADDED Requirements

### Requirement: Missing file is named
When a JetBrains IDE answers 403 or 404 to the file request while its `/api/about` answers 2xx, the message SHALL read "<IDE> could not find <path>. Check that the project root in Settings is the folder <IDE> has open. The path is copied." and SHALL NOT mention "Allow unsigned requests".

#### Scenario: Wrong project root [unit]
- **GIVEN** `/api/about` answers 200 with `productName` "WebStorm"
- **WHEN** the file request for `C:/dev/app/src/user-card.ts` answers 404
- **THEN** the message is "WebStorm could not find C:/dev/app/src/user-card.ts. Check that the project root in Settings is the folder WebStorm has open. The path is copied."

#### Scenario: Stub IDE [e2e]
- **GIVEN** a stub server answers `/api/about` with 200 and `/api/file` with 404
- **WHEN** the user presses Open in editor
- **THEN** the inspector shows the missing-file message

## MODIFIED Requirements

### Requirement: JetBrains refusal names the setting
When a JetBrains IDE refuses the file request and its `/api/about` is refused too, the message SHALL read "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied." (the refused `/api/about` gives no product name).

#### Scenario: WebStorm [unit]
- **GIVEN** WebStorm refuses unsigned requests, so `/api/about` and the file request both answer 404
- **WHEN** Open in editor runs
- **THEN** the message is "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied."

#### Scenario: Stub IDE [e2e]
- **GIVEN** a local stub server on a test port answers 404 on `/api/about` and on `/api/file`
- **WHEN** the user presses Open in editor with a Custom URL `http://127.0.0.1:<port>/api/file/{path}:{line}:{column}` for that port
- **THEN** the inspector shows the refusal message

### Requirement: No IDE answer
When the JetBrains request gets no answer within 3 s the message SHALL read "No JetBrains IDE answers on port <port>. Start the IDE, or choose another IDE in Settings. The path is copied." followed by "<IDE> answers on port <p>." for each other port from 63342 to 63352 whose `/api/about` answers, at most 3.

#### Scenario: RustRover on the next port [unit]
- **GIVEN** nothing answers on 63342 and RustRover answers `/api/about` on 63343
- **WHEN** Open in editor runs
- **THEN** the message is "No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied. RustRover answers on port 63343."
