## Why

The user asked on 2026-12-22 to prepare the next release candidate. 2.0.0-rc.2 is from 2026-12-17; since then about 870 commits (313 `feat` or `fix`) and rounds 60 to 89 changed what users see. The README, the Antora start page and footer now say that the project has no relationship with the Aurelia team and that the Aurelia name, logo and designs belong to their rights holders (`f900d7f5`, `776f2ae2`); the user guide does not say it yet.

## What Changes

- Version 2.0.0-rc.3: `package.json` `version` and `manifest.json` `version_name` (with `bun scripts/set-version.mjs 2.0.0-rc.3`); `manifest.json` `version` stays `2.0.0`.
- `CHANGELOG.md`: a `[2.0.0-rc.3]` section with Added, Changed, Fixed and Removed in user words, changes since 2.0.0-rc.2, grouped by surface like rc.2, including the note on the Aurelia team and the Aurelia marks.
- `docs/store/release-notes-2.0.0-rc.3.md`: at most 20 lines from Added (`tests/release-files.spec.ts` reads it for the `package.json` version).
- Every place that names rc.2 as the current version: the README "Release candidate" line, `docs/store/listing.md` title, the Settings footer example in `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/settings.adoc`. Mentions of `@aurelia/*` rc.2 (the framework) stay.
- `docs/user-guide.md` gets the same short note as the README at its top.
- Local only: no tag, no push, no zip for a store, no release workflow, `scripts/prepare-release.sh` is not run.

## Capabilities

### Modified Capabilities
- `release-packaging`: an rc.3 changelog section and release text; release candidates are prepared locally.
- `user-docs`: the relationship and rights note in the README, the user guide and the Antora site.

## Impact

Files: `package.json` (version only), `manifest.json` (`version_name` only), `CHANGELOG.md`, `docs/store/release-notes-2.0.0-rc.3.md`, `docs/store/listing.md` (title), `README.md`, `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/settings.adoc`. No code, no hook bytes, no dependency. Visible: the Settings footer reads "Aurelia DevTools 2.0.0-rc.3".
