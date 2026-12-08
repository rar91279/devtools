## Why

RC1 needs a version string, and today nothing can carry one. `package.json` and `manifest.json` are both `2.0.0`; `scripts/prepare-release.sh` accepts only `X.Y.Z`; `.github/workflows/chrome-store-deploy.yml` writes the release tag into `manifest.json` `version`, which Chrome refuses for `2.0.0-rc.1` (one to four dot-separated integers). A pre-release tag would also be uploaded to the store by the same workflow.

Roadmap feature id: `rc1-version` (roadmap "Next: round 22", item 6; architecture §28 R22-6; `closeout-round-22.md` #20).

## What Changes

- `package.json` `2.0.0-rc.1`; `manifest.json` `version` `2.0.0` and new `version_name` `2.0.0-rc.1` (ASK USER round 22, default).
- `prepare-release.sh` accepts `X.Y.Z` and `X.Y.Z-rc.N` and writes the pair; a final release removes `version_name`.
- The deploy and prepare workflows use the same mapping; the deploy job skips GitHub pre-releases.
- The Settings footer shows `version_name` when present.
- `docs/deployment.md` gains a "Pre-releases" section.

## Capabilities

### New Capabilities
- `release-packaging`: version pair and pre-release handling (this change); later round 22 changes add the store listing, privacy policy, changelog and the RC gate.

### Modified Capabilities
None.

## Impact

`package.json`, `manifest.json`, `scripts/prepare-release.sh`, `.github/workflows/chrome-store-deploy.yml`, `.github/workflows/prepare-release.yml`, `docs/deployment.md`, `src/sidebar/sidebar-debug-host.ts` (version read) and its test. No permission, no dependency, no pre-hook bytes. Nothing is tagged, pushed or uploaded.
