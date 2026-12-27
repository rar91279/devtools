## MODIFIED Requirements

### Requirement: Docs numbers match the build
Versions, minimum browser and tool versions, limits, list lengths and time limits named in the user guide, the Antora pages and the README SHALL match the code, `package.json` and `manifest.json` of the same commit.

#### Scenario: Version [manual]
- **WHEN** a reader compares the README's release line with `package.json`
- **THEN** they name the same version
