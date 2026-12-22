## ADDED Requirements

### Requirement: Release candidate 2.0.0-rc.3
`package.json` SHALL be `2.0.0-rc.3` with `manifest.json` `version` `2.0.0` and `version_name` `2.0.0-rc.3`. `CHANGELOG.md` SHALL have a dated `2.0.0-rc.3` section listing the user-visible changes since 2.0.0-rc.2, and `docs/store/release-notes-2.0.0-rc.3.md` SHALL hold its short release text. No place SHALL name 2.0.0-rc.2 as the current version.

#### Scenario: RC3 section [unit]
- **WHEN** `package.json` is `2.0.0-rc.3`
- **THEN** `CHANGELOG.md` has a `2.0.0-rc.3` section with Added, Changed, Fixed and Removed, and `docs/store/release-notes-2.0.0-rc.3.md` has between 1 and 20 list lines

### Requirement: Release candidates are prepared locally
Agents SHALL prepare a release candidate only in the working copy: version, changelog, release text and build. They SHALL NOT run `scripts/prepare-release.sh`, create or push a tag, push a branch, zip for or upload to a store, or run or dispatch a release workflow; those are the maintainer's.

#### Scenario: Local preparation [manual]
- **WHEN** the rc.3 preparation is done
- **THEN** `git tag` lists no `v2.0.0-rc.3` and `dist/manifest.json` `version_name` is `2.0.0-rc.3`
