## Context

HEAD `776f2ae2`. Built last in round 89, after items 0 and 1, so the changelog can name them.

The rc.2 pattern: `24c5ef83` (CHANGELOG section), `9372b0bd` (listing and release notes), `af4d5e74` (Settings footer example in the guide and `settings.adoc`), `82b13585` (version pair). Format of `CHANGELOG.md`: `## [2.0.0-rc.2] - 2026-12-17`, a one-line intro ("Second release candidate for 2.0.0. Changes since 2.0.0-rc.1."), then `### Added` with bold surface groups (**Aurelia panel**, **Components**, **Inspector**, ...), `### Changed`, `### Fixed`, `### Removed`.

Checks that read these files: `tests/release-files.spec.ts` (dated section for the `package.json` version with all four lists, every tab and the Elements pane named somewhere in the file, no change id of `openspec/changes` or its archive and no `R<n>-<n>`, release notes 1 to 20 list lines), `tests/set-version.spec.ts`, `tests/open-in-sources-wording.spec.ts` (skips only the rc.1 release notes, so the rc.3 notes follow the wording rules).

`grep -rn "rc\.2"` at HEAD outside `node_modules`, `dist`, `.git`, `openspec` and `docs/team`: `README.md:13`, `CHANGELOG.md` (the rc.2 section, stays), `manifest.json`, `package.json` (`version`; the `@aurelia/*` ranges stay), `docs/store/listing.md:1`, `docs/store/release-notes-2.0.0-rc.2.md` (stays), `docs/user-guide.md:3058`, `docs/antora/modules/ROOT/pages/settings.adoc:81`, `docs/deployment.md:26` (a tag example, not "current"; may stay), framework mentions in `e2e/tests/router-*.spec.ts` and `openspec/specs/router-inspection` (stay), fixture lockfiles (stay).

Release checks to name for QA and the user: `docs/team/release-checks.md` (five manual checks in real Chrome) and the `release-packaging` "Release candidate gate" (unit, lint, build, both fixture builds, full Playwright, Aurelia 1 specs x3, docs screenshots, soak, `openspec validate --specs --strict`, pre-hook at most 4,096, no test or fixture files in `dist/`). `scripts/prepare-release.sh` steps (read, never run): frozen install, lint, test, build, required files in `dist/`, `dist/manifest.json` `version_name` equals the version.

## Verify first

1. `git log --oneline 82b13585..HEAD` and the round 60 to 89 status lines of `docs/team/roadmap.md`: list user-visible changes; drop test, docs-process and refactor-only commits. Check each line against the user guide's words.
2. Grep again for rc.2 after the edits; only the places named above as "stays" remain.
3. `bun test tests/release-files.spec.ts tests/set-version.spec.ts tests/open-in-sources-wording.spec.ts` after the version change.

## Decisions

**D1 Version.** `bun scripts/set-version.mjs 2.0.0-rc.3` (the same script the workflows use; it only writes the two JSON files). Not `prepare-release.sh`.

**D2 Changelog.** `## [2.0.0-rc.3] - <date of the version commit>`, intro "Third release candidate for 2.0.0. Changes since 2.0.0-rc.2.", the four lists, grouped like rc.2. An empty list says "Nothing removed." rather than being left out (the unit check needs all four headings). The note on the Aurelia team and marks is one Changed line (README, user guide, documentation site).

**D3 Release text.** `docs/store/release-notes-2.0.0-rc.3.md` like the rc.2 file: title, one-line intro, at most 20 lines from Added.

**D4 Guide note.** The README's two sentences at the top of `docs/user-guide.md`, in the guide's plain words. `docs/antora/modules/ROOT/pages/index.adoc` already has them; `docs/antora/supplemental-ui/*` and `timeline.adoc` are not touched.

**D5 Commits.** Two, like rc.2: `docs(release): write the 2.0.0-rc.3 changelog and release notes` (changelog, release notes, listing title, guide note and footer examples, README line) and `build(release): set the version to 2.0.0-rc.3` (the two JSON files). Then `bun run build`. No tag, no push, no zip, no workflow.

## Copy

- README: "Release candidate: 2.0.0-rc.3. Not yet on the Chrome Web Store; install it from a local build (see [Installation](#installation))."
- Settings footer example: "Aurelia DevTools 2.0.0-rc.3".

## Risks

- A long Added list: keep to surfaces and user words; the release text stays at 20 lines.
- A change id slipping into the changelog: `tests/release-files.spec.ts` catches it.

## Results

Built 2026-12-22 on `54d4b84e`.

- Verify 1: `git log 82b13585..HEAD` has 876 commits, 313 of them feat or fix. Test, docs-process, refactor and byte-trim commits were dropped; each changelog line uses the user guide's words. The changelog has a Removed line (the Chrome 128 gate for the Performance panel track), so "Nothing removed." was not needed.
- `tests/release-files.spec.ts` got a "relationship and rights note" check for `README.md`, `docs/user-guide.md` and `index.adoc` (red for the guide first, then the note was added).
- Commits: `7876873c` docs(release) (changelog, release notes with 13 lines, listing title, README line, footer examples, guide note, unit check), `cbe4eb66` build(release) (`package.json` 2.0.0-rc.3, `manifest.json` version 2.0.0 and version_name 2.0.0-rc.3).
- Verify 2: rc.2 is left only in the rc.2 changelog section and release notes, `docs/deployment.md` (a tag example), the `@aurelia/*` and `aurelia` framework ranges and code comments about the framework, and the fixture files.
- Verify 3: `bun test tests/release-files.spec.ts tests/set-version.spec.ts tests/open-in-sources-wording.spec.ts` 20 pass. `bun run lint` clean. `bun run build`: `dist/manifest.json` version_name 2.0.0-rc.3; hook.js 254,598, hook-plugins.js 16,707, pre-hook 3,714 bytes.
- No tag (`git tag -l v2.0.0-rc.3` is empty), no push, no zip, no workflow; `scripts/prepare-release.sh` was read, not run.
- Seen, not changed: `manifest.json` `author` is "Aurelia Team" and the package is `@aurelia/devtools` in the `aurelia/devtools` repository; whether that fits the relationship note is the maintainer's call.
