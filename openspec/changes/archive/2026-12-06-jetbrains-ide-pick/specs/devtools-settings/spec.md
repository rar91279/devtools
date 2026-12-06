## ADDED Requirements

### Requirement: JetBrains IDE choice
With the JetBrains preset, the Editor group SHALL show a select "IDE" listing the JetBrains IDEs whose `/api/about` answers on ports 63342 to 63352 as "<productName> (port <p>)" in port order, found by one scan when the group is shown, and a button "Search again". The choice SHALL be stored as `port` in `au-devtools.editor` and SHALL set the port of the JetBrains URL.

#### Scenario: Two IDEs [unit]
- **GIVEN** WebStorm answers on 63342 and RustRover on 63343
- **WHEN** Settings shows the JetBrains preset and the user chooses "RustRover (port 63343)"
- **THEN** `au-devtools.editor` has `port: 63343` and Open in editor requests `http://localhost:63343/api/file/…`

#### Scenario: Other presets [unit]
- **WHEN** the preset is VS Code
- **THEN** there is no "IDE" select and no scan runs

#### Scenario: Pick in real DevTools [e2e]
- **GIVEN** two stub IDEs on test ports
- **WHEN** the user chooses the second one in Settings and presses Open in editor
- **THEN** the second stub receives the file request

### Requirement: JetBrains IDE choice without an answer
The port in use (the stored port, else 63342) SHALL stay selected as "Port <p> (not answering)" when it does not answer, among the found IDEs in port order; with nothing found and nothing stored the only option SHALL be "Port 63342 (no IDE found)". While scanning the select SHALL be disabled with the one option "Searching for JetBrains IDEs…".

#### Scenario: Nothing found [unit]
- **WHEN** no port answers and no port is stored
- **THEN** the "IDE" select has the one option "Port 63342 (no IDE found)"

#### Scenario: Stored IDE closed [unit]
- **WHEN** port 63343 is stored and does not answer
- **THEN** "Port 63343 (not answering)" is selected
