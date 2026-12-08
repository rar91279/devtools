## ADDED Requirements

### Requirement: Changelog per release
`CHANGELOG.md` SHALL have a dated section for every version in `package.json` that is built for release, with Added, Changed, Fixed and Removed lists in user words and without internal change ids. A short release text of at most 20 lines from Added SHALL be kept in `docs/store/release-notes-<version>.md`.

#### Scenario: RC1 section [unit]
- **WHEN** `package.json` is `2.0.0-rc.1`
- **THEN** `CHANGELOG.md` has a `2.0.0-rc.1` section with the four lists, names every panel tab and the Elements pane, and no line contains a change id or an `R<n>-<n>` decision id

#### Scenario: RC1 release notes [unit]
- **WHEN** `package.json` is `2.0.0-rc.1`
- **THEN** `docs/store/release-notes-2.0.0-rc.1.md` has between 1 and 20 list lines
