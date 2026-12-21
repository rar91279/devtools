## MODIFIED Requirements

### Requirement: File search word
The Components search SHALL read `file:<text>` as a qualifier that keeps rows whose component name is the file name of a page source-map source whose path contains `<text>` (case-insensitive, `\` read as `/`), combined with the other words by AND, on Aurelia 1 and 2. For a source whose file name is `index`, the folder name SHALL stand for the file name. The Unknown filter and no-match hints SHALL name `file:<path>`.

#### Scenario: Folder [unit]
- **WHEN** the map sources are `src/users/user-card.ts` and `src/app.ts` and the search is `file:users/`
- **THEN** `user-card` rows match and `app` does not

#### Scenario: Pascal file name [unit]
- **WHEN** the map source is `src/users/UserCard.ts` and the search is `file:users`
- **THEN** `user-card` rows match

#### Scenario: Index file in a component folder [unit]
- **WHEN** the map sources are `src/components/user-card/index.ts` and `src/app.ts` and the search is `file:components/`
- **THEN** `user-card` rows match and `app` does not

#### Scenario: File word in Chrome [e2e]
- **WHEN** on both fixtures the user types `file:` followed by the folder of one fixture component in the Components Find component box
- **THEN** that component's row matches and the root does not
