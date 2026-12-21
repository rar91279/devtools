## ADDED Requirements

### Requirement: File search word
The Components search SHALL read `file:<text>` as a qualifier that keeps rows whose component name is the file name of a page source-map source whose path contains `<text>` (case-insensitive, `\` read as `/`), combined with the other words by AND, on Aurelia 1 and 2. The Unknown filter and no-match hints SHALL name `file:<path>`.

#### Scenario: Folder [unit]
- **WHEN** the map sources are `src/users/user-card.ts` and `src/app.ts` and the search is `file:users/`
- **THEN** `user-card` rows match and `app` does not

#### Scenario: Pascal file name [unit]
- **WHEN** the map source is `src/users/UserCard.ts` and the search is `file:users`
- **THEN** `user-card` rows match

#### Scenario: File word in Chrome [e2e]
- **WHEN** on both fixtures the user types `file:` followed by the folder of one fixture component in the Components Find component box
- **THEN** that component's row matches and the root does not

### Requirement: File search reads the source maps once
The source maps SHALL be read on the first `file:` word and kept until the page reloads; while they load the search SHALL show its busy state. With no source map on the page the search SHALL say "file: needs source maps; none were found on this page.".

#### Scenario: Read once [unit]
- **WHEN** the search is `file:a`, then `file:ab`
- **THEN** the maps are read once

#### Scenario: No maps [unit]
- **WHEN** no source map loads and the search is `file:users`
- **THEN** "file: needs source maps; none were found on this page." is shown
