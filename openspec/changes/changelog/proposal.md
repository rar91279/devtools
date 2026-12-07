## Why

There is no CHANGELOG and no release notes. RC1 testers need to know what changed since 1.2.0, the last release before the rewrite: nine tabs, Aurelia 1 parity, and many fixes across rounds 1-22.

Roadmap feature id: `changelog` (roadmap "Next: round 22", item 9; architecture §28 R22-9; `closeout-round-22.md` #27).

## What Changes

- New `CHANGELOG.md` (Keep a Changelog form): `2.0.0-rc.1` with Added, Changed, Fixed, Removed; then `1.2.0` as the last release before the rewrite.
- New `docs/store/release-notes-2.0.0-rc.1.md`: the Added list shortened to at most 20 lines.
- `docs/deployment.md` and `scripts/prepare-release.sh` point to `CHANGELOG.md`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `release-packaging`: ADDED "Changelog per release".

## Impact

New `CHANGELOG.md`, `docs/store/release-notes-2.0.0-rc.1.md`, `docs/deployment.md`, `scripts/prepare-release.sh` (one line). No code.
