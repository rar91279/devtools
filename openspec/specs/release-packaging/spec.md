# release-packaging Specification

## Purpose

How a release version is written into package.json and manifest.json, how release candidates are named, and how the store workflow keeps pre-releases out of the Chrome Web Store.

## Requirements

### Requirement: Version pair
`package.json` SHALL hold the full version (`X.Y.Z` or `X.Y.Z-rc.N`). `manifest.json` `version` SHALL hold only the numeric `X.Y.Z`, and `version_name` SHALL hold the full version exactly when it has a pre-release suffix.

#### Scenario: Release candidate [unit]
- **WHEN** the release script is given `2.0.0-rc.1`
- **THEN** `package.json` is `2.0.0-rc.1`, `manifest.json` `version` is `2.0.0` and `version_name` is `2.0.0-rc.1`

#### Scenario: Final release [unit]
- **WHEN** the release script is given `2.0.0`
- **THEN** `manifest.json` `version` is `2.0.0` and it has no `version_name`

### Requirement: Pre-releases are never uploaded
The store deploy workflow SHALL skip GitHub releases marked as pre-release and SHALL refuse a manual version with a pre-release suffix.

#### Scenario: Pre-release published [unit]
- **WHEN** a GitHub release `v2.0.0-rc.1` marked as pre-release is published
- **THEN** the deploy job does not run

### Requirement: Shown version
The Settings footer SHALL show `version_name` when the manifest has one, else `version`.

#### Scenario: RC build [unit]
- **WHEN** the manifest has `version` `2.0.0` and `version_name` `2.0.0-rc.1`
- **THEN** the footer reads "Aurelia DevTools 2.0.0-rc.1"
