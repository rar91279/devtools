## ADDED Requirements

### Requirement: No maintainer text in the user guide
`docs/user-guide.md` and the Antora pages SHALL hold only text for extension users. Release and maintainer checklists SHALL live under `docs/team/` (the manual release checks in `docs/team/release-checks.md`).

#### Scenario: Release checks moved [unit]
- **WHEN** the docs are read
- **THEN** `docs/user-guide.md` does not contain "for maintainers" and `docs/team/release-checks.md` contains "Manual checks, once per release"
