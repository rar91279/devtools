# Tasks

Built last in round 89, after the other items. Developers run only the unit tests they touch, `bun run lint` and `bun run build`; never Playwright. Never run `scripts/prepare-release.sh`, never tag, push, zip for a store or run a release workflow.

## 1. Verify

- [x] 1.1 Design "Verify first" 1: the user-visible changes since 2.0.0-rc.2, from `git log 82b13585..HEAD` and the roadmap rounds.

## 2. Build

- [x] 2.1 `CHANGELOG.md` `[2.0.0-rc.3]` section (Added, Changed, Fixed, Removed; includes the relationship and rights note) and `docs/store/release-notes-2.0.0-rc.3.md` (at most 20 lines).
- [x] 2.2 README "Release candidate" line, `docs/store/listing.md` title, Settings footer example in `docs/user-guide.md` and `settings.adoc`; the relationship and rights note at the top of `docs/user-guide.md` (unit first: `tests/release-files.spec.ts` checks the note in the README, the guide and `index.adoc`). Commit `docs(release): ...`.
- [x] 2.3 `bun scripts/set-version.mjs 2.0.0-rc.3`; `manifest.json` `version` stays `2.0.0`. Unit: `tests/release-files.spec.ts`, `tests/set-version.spec.ts`, `tests/open-in-sources-wording.spec.ts`. Commit `build(release): ...`; `bun run build`; `dist/manifest.json` `version_name` is `2.0.0-rc.3`.
- [x] 2.4 Grep for rc.2 as the current version (design Verify 2).

## 3. QA

- [x] 3.1 QA: the release candidate gate (`release-packaging`) on the rc.3 commit, the round 89 QA extra runs, and the five manual checks of `docs/team/release-checks.md` in the manual checklist.
