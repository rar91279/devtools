## ADDED Requirements

### Requirement: Changelog per release
`CHANGELOG.md` SHALL have a section for every version in `package.json` that is built for release, with Added, Changed, Fixed and Removed lists in user words and without internal change ids.

#### Scenario: RC1 section [unit]
- **WHEN** `package.json` is `2.0.0-rc.1`
- **THEN** `CHANGELOG.md` has a `2.0.0-rc.1` section and no line in it contains a change id or an `R<n>-<n>` decision id
