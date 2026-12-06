## MODIFIED Requirements

### Requirement: JetBrains IDE choice
With the JetBrains preset, the Editor group SHALL show a select "IDE" and a button "Search again". Switching the preset to JetBrains and "Search again" SHALL scan ports 63342 to 63352 once and list the JetBrains IDEs whose `/api/about` answers as "<productName> (port <p>)" in port order. The choice SHALL be stored as `port` and `product` in `au-devtools.editor` and SHALL set the port of the JetBrains URL.

#### Scenario: Two IDEs [unit]
- **GIVEN** WebStorm answers on 63342 and RustRover on 63343
- **WHEN** the user switches the preset to JetBrains and chooses "RustRover (port 63343)"
- **THEN** `au-devtools.editor` has `port: 63343` and `product: 'RustRover'` and Open in editor requests `http://localhost:63343/api/file/…`

#### Scenario: Search again [unit]
- **WHEN** the user presses "Search again"
- **THEN** each of the 11 ports is asked once

#### Scenario: Other presets [unit]
- **WHEN** the preset is VS Code
- **THEN** there is no "IDE" select and no scan runs

#### Scenario: Pick in real DevTools [e2e]
- **GIVEN** two stub IDEs on test ports
- **WHEN** the user switches the preset to JetBrains, chooses the second one in Settings and presses Open in editor
- **THEN** the second stub receives the file request

## ADDED Requirements

### Requirement: No IDE scan when Settings opens
Opening Settings with the JetBrains preset already stored SHALL send no request and SHALL show the stored choice as "<productName> (port <p>)", or "Port <p>" when no product name is stored.

#### Scenario: Stored IDE [unit]
- **GIVEN** `au-devtools.editor` holds the JetBrains preset with `port: 63343` and `product: 'RustRover'`
- **WHEN** Settings opens
- **THEN** no `/api/about` request is made and the "IDE" select shows "RustRover (port 63343)"

#### Scenario: Stored port without a name [unit]
- **GIVEN** `au-devtools.editor` holds the JetBrains preset with `port: 63342` and no `product`
- **WHEN** Settings opens
- **THEN** no request is made and the select shows "Port 63342"
