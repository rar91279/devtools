# Tasks

TDD where there is code. `bun test`, `bun run lint` (zero warnings), `bun run build`. Local only: no tag, no push, no upload. `dist/build/prehook.js` byte-identical.

## 1. Footer

- [x] 1.1 Unit first: the host answers `version_name` when present, else `version` (mocked `chrome.runtime.getManifest`).
- [x] 1.2 Implement D4.

## 2. Release files

- [x] 2.1 A dry-run check first (a `bun` test that runs the script's version block against a temp copy of both JSON files, or `bash` with a temp dir): `2.0.0-rc.1` and `2.0.0` give the pairs of the delta spec; `2.0.0-beta` is refused.
- [x] 2.2 Implement D2 in `scripts/prepare-release.sh`; `bash -n` clean.
- [x] 2.3 Implement D3 in both workflows (no run; read-checked by the Senior Engineer).
- [x] 2.4 Set `package.json` `2.0.0-rc.1`, `manifest.json` `version_name` `2.0.0-rc.1` (or the user's answer to the ASK USER).
- [x] 2.5 `bun run build`; `dist/manifest.json` has the pair; the e2e harness loads the unpacked build (one Playwright spec, `detection.spec.ts`).

## 3. Close

- [x] 3.1 `docs/deployment.md` "Pre-releases" (Copy); README "Release Process" is item 8.
- [x] 3.2 Sync the new spec `release-packaging`; `openspec validate rc1-version --strict`.
- [x] 3.3 Senior Engineer review: approve, 2 findings, none actionable.
