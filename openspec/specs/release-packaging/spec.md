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

### Requirement: Permissions are justified
Every entry of `manifest.json` `permissions`, `host_permissions` and `optional_host_permissions` SHALL have one justification line and one code reference in `docs/store/listing.md`, which also says whether Chrome grants it at install (`at install`) or keeps it optional (`optional, not requested`). A permission no code uses SHALL be removed; the optional host entries are kept as the user decided on 2026-12-14 and are justified by the reads they would cover.

#### Scenario: Audit table [unit]
- **WHEN** the listing's permission table is compared with `manifest.json`
- **THEN** each manifest entry of the three keys has exactly one row with a code reference and the right "Granted" value, and no row names a permission the manifest lacks

### Requirement: Privacy policy matches the build
`PRIVACY_POLICY.md` SHALL name only permissions the manifest declares, SHALL say that settings are kept in the extension's local storage, that files are written only when the user saves them, and that Open in editor and the JetBrains IDE search in Settings contact only the user's own IDE on localhost.

#### Scenario: No phantom permission [unit]
- **WHEN** the permission names in `PRIVACY_POLICY.md` are compared with `manifest.json`
- **THEN** every named permission is declared in the manifest

### Requirement: Store images
With `STORE=1`, the docs screenshot spec SHALL write only five 1280x800 screenshots and one 440x280 small promo tile to `docs/store/`. Without it, the spec SHALL write only the guide screenshots.

#### Scenario: Store pass [e2e]
- **WHEN** `STORE=1` runs `e2e/docs/screenshots.spec.ts`
- **THEN** `docs/store/` holds six PNG files with those sizes

### Requirement: Changelog per release
`CHANGELOG.md` SHALL have a dated section for every version in `package.json` that is built for release, with Added, Changed, Fixed and Removed lists in user words and without internal change ids. A short release text of at most 20 lines from Added SHALL be kept in `docs/store/release-notes-<version>.md`.

#### Scenario: RC1 section [unit]
- **WHEN** `package.json` is `2.0.0-rc.1`
- **THEN** `CHANGELOG.md` has a `2.0.0-rc.1` section with the four lists, names every panel tab and the Elements pane, and no line contains a change id or an `R<n>-<n>` decision id

#### Scenario: RC1 release notes [unit]
- **WHEN** `package.json` is `2.0.0-rc.1`
- **THEN** `docs/store/release-notes-2.0.0-rc.1.md` has between 1 and 20 list lines

### Requirement: Release candidate gate
A release candidate SHALL be declared ready only when, on its commit, the unit suite, lint, build, both fixture builds, the full Playwright suite, the Aurelia 1 specs three times, the docs screenshots, the soak check and `openspec validate --specs --strict` pass, the pre-hook is at most 4096 bytes, and the packaged `dist/` contains no test or fixture files.

#### Scenario: RC1 gate [e2e]
- **WHEN** every check above has run on the RC1 commit
- **THEN** the QA report lists each result and the roadmap status line names the commit as RC1 ready only if all passed

### Requirement: Minified page hook
The production build SHALL minify `build/hook.js` without keeping function and class names, SHALL ship no source map for it, and the watch build SHALL keep it unminified; the built hook SHALL stay under the byte bar recorded in the `round-30-leftovers` design and SHALL still install the devtools hook global.

#### Scenario: Size and install [e2e]
- **WHEN** the production build's `hook.js` is loaded into a blank page
- **THEN** it is under the byte bar, `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` is defined and no other page global is added outside `__AURELIA_DEVTOOLS_*`

#### Scenario: Hook behaviour unchanged [e2e]
- **WHEN** the hook e2e groups run on the minified build on both fixtures
- **THEN** they pass as on the unminified build

#### Scenario: No kept names [unit]
- **WHEN** the production `hook.js` is read
- **THEN** it contains no esbuild `__name` helper call

### Requirement: Page script byte bars
The production build SHALL fail when `build/hook.js` is larger than 260,000 bytes, `build/hook-plugins.js` is larger than 20,000 bytes or `build/prehook.js` is larger than 4,096 bytes, with a message naming the file, its size and the bar. Watch builds SHALL not check the bars. A unit test SHALL pin the hook's public method names, so a refactor that drops or renames one fails.

#### Scenario: Hook over the bar [build]
- **WHEN** the hook bundle comes out at 260,001 bytes or more in a production build
- **THEN** the build stops with "hook.js is <n> bytes, over the 260000-byte bar"

#### Scenario: Within the bars [build]
- **WHEN** `bun run build` runs on the round 60 tree
- **THEN** it succeeds and `build/hook.js` is at least 3,000 bytes smaller than 249,715, or the change's Results record why less was possible

#### Scenario: Round 80 merges shrink the hook [build]
- **WHEN** `bun run build` runs after the round 80 hook merges
- **THEN** `build/hook.js` is smaller than 254,731 bytes and every hook method of the round 79 build is still there

#### Scenario: Method names pinned [unit]
- **WHEN** a change removes or renames a method of the global hook
- **THEN** the method-name unit case fails and names the method

### Requirement: Microsoft Edge check
The same `dist` build SHALL be checked in Microsoft Edge by an opt-in end-to-end spec (`EDGE=1`) on both fixtures, and the user guide's Install section and the Antora index page SHALL say that Edge loads the same folder in `edge://extensions` with Developer mode on, naming the Edge version checked. Edge SHALL NOT be part of the default suite and SHALL need no Edge-specific code.

#### Scenario: Edge loads the build [e2e]
- **WHEN** `EDGE=1` and the spec starts Edge headless with the built extension on either fixture
- **THEN** the detector shows the detected state, the Aurelia panel lists `user-card`, and the Elements pane shows the selected component

#### Scenario: Install names Edge [manual]
- **WHEN** a reader opens Install in the user guide or the Antora index page
- **THEN** it says "Microsoft Edge: load the same `dist` folder in `edge://extensions` with Developer mode on; checked with Edge 158."

### Requirement: No unused runtime helper library
The extension's `package.json` SHALL NOT list `tslib`, and `tsconfig.json` SHALL NOT set `importHelpers`; the lockfile SHALL hold no registry URL (every package comes from the default npm registry).

#### Scenario: Package check [unit]
- **WHEN** `package.json`, `tsconfig.json` and `bun.lock` are read
- **THEN** no dependency is named `tslib`, `compilerOptions.importHelpers` is not true and no lockfile line contains a registry URL

### Requirement: Required and optional host permissions
`manifest.json` SHALL declare `http://localhost/*` and `http://127.0.0.1/*` as `host_permissions` and `file:///*`, `http://*/*` and `https://*/*` as `optional_host_permissions`, and no other host or API permission.

#### Scenario: Manifest [unit]
- **WHEN** `manifest.json` is read
- **THEN** `host_permissions` is exactly `http://localhost/*`, `http://127.0.0.1/*`, `optional_host_permissions` is exactly `file:///*`, `http://*/*`, `https://*/*`, and `permissions` is empty

### Requirement: No dead view-model members
A unit test SHALL fail when a class member of a view-model under `src/panel`, `src/sidebar` or `src/sources` is named only at its definition in `src/` (`.ts` and `.html`) and nowhere in `e2e/`, except Aurelia lifecycle callbacks, constructors and `*Changed` callbacks. Unit tests alone SHALL NOT count as a reader.

#### Scenario: Clean tree [unit]
- **WHEN** the guard runs on the round 80 tree after the clean-code pass
- **THEN** it finds no member

#### Scenario: Dead getter [unit]
- **WHEN** a view-model gets a getter that no template, no other source file and no e2e spec names
- **THEN** the guard fails and names the file and the getter

### Requirement: Build prints byte headroom
A production build SHALL print the size, the bar and the bytes left for `hook.js`, `hook-plugins.js`, `hook-agents.js` and the pre-hook. A watch build is unminified, so it SHALL neither check nor print the bars.

#### Scenario: Production build [unit]
- **WHEN** `bun run build` finishes
- **THEN** the output has a line "hook.js <size> / 260,000 bytes (<n> left)" and the same for the other three bars

### Requirement: Round 88 hook headroom
The round 88 production build SHALL make `build/hook.js` at least 3,000 bytes smaller than 259,648 bytes (round 87), or the change's Results SHALL record why less was possible. Every hook method of the round 87 build SHALL still be there, with the fields its readers use, and the byte bars SHALL stay as they are.

#### Scenario: Hook smaller [build]
- **WHEN** `bun run build` runs after the round 88 cuts
- **THEN** `build/hook.js` is at most 256,648 bytes, and the method-name pin passes unchanged

#### Scenario: Framework names unchanged [unit]
- **WHEN** the word-coded framework class names are decoded
- **THEN** the set holds exactly the names of the round 87 list

### Requirement: Round 94 hook headroom
The round 94 production build SHALL make `build/hook.js` at least 3,000 bytes smaller than 258,957 bytes before the features of the round are added, or the change's Results SHALL record why less was possible. Only the three creation recording methods MAY move to `build/hook-plugins.js`; every other hook method SHALL stay, and the byte bars SHALL stay as they are.

#### Scenario: Hook smaller [build]
- **WHEN** `bun run build` runs after the round 94 cuts
- **THEN** `build/hook.js` is at most 255,957 bytes and `build/hook-plugins.js` at most 20,000

#### Scenario: Creations on demand [unit]
- **WHEN** the Memory tab starts Record creations in a page without the on-demand script
- **THEN** the script is evaluated once and the recording runs

### Requirement: Release candidate 2.0.0-rc.5
`package.json` SHALL be `2.0.0-rc.5` with `manifest.json` `version` `2.0.0` and `version_name` `2.0.0-rc.5`. `CHANGELOG.md` SHALL have a dated `2.0.0-rc.5` section listing the user-visible changes since 2.0.0-rc.4, and `docs/store/release-notes-2.0.0-rc.5.md` SHALL hold its short release text. No place SHALL name 2.0.0-rc.4 as the current version.

#### Scenario: RC5 section [unit]
- **WHEN** `package.json` is `2.0.0-rc.5`
- **THEN** `CHANGELOG.md` has a `2.0.0-rc.5` section with Added, Changed, Fixed and Removed, and `docs/store/release-notes-2.0.0-rc.5.md` has between 1 and 20 list lines

### Requirement: Release candidates are prepared locally
Agents SHALL prepare a release candidate only in the working copy: version, changelog, release text and build. They SHALL NOT run `scripts/prepare-release.sh`, create or push a tag, push a branch, zip for or upload to a store, or run or dispatch a release workflow; those are the maintainer's.

#### Scenario: Local preparation [manual]
- **WHEN** the rc.5 preparation is done
- **THEN** `git tag` lists no `v2.0.0-rc.5` and `dist/manifest.json` `version_name` is `2.0.0-rc.5`

### Requirement: Agent script byte bar
The production build SHALL fail when `build/hook-agents.js` is larger than 30,000 bytes, and SHALL print its size, bar and bytes left like the other page scripts. The other bars SHALL stay as they are. The hook's build stamp SHALL change when any module that a page script imports changes, at any depth.

#### Scenario: Within the bars [build]
- **WHEN** `bun run build` runs
- **THEN** it prints "hook-agents.js <size> / 30,000 bytes (<n> left)", and `hook.js` is smaller than 253,669 bytes after this change

#### Scenario: Nested import [unit]
- **WHEN** a module changes that only another shared module imports
- **THEN** the stamp changes

### Requirement: Round 97 hook headroom
Before the hook features of round 97 are added, the production build SHALL leave at least 2,000 bytes free in `build/hook.js`, or the change's Results SHALL record why less was possible. Every public hook method SHALL stay, no page script SHALL be added and the byte bars SHALL stay as they are.

#### Scenario: Room is made [unit]
- **WHEN** the production build runs after the change
- **THEN** it prints at least 2,000 bytes left for `hook.js`, or the Results name the reason, and the method-name pin is unchanged

### Requirement: Round 98 hook headroom
Before the hook features of round 98 are added, the production build SHALL leave at least 1,400 bytes free in `build/hook.js`, or the change's Results SHALL record why less was possible. Every public hook method SHALL stay, no page script SHALL be added and the byte bars SHALL stay as they are.

#### Scenario: Room is made [unit]
- **WHEN** the production build runs after the change
- **THEN** it prints at least 1,400 bytes left for `hook.js`, or the Results name the reason, and the method-name pin is unchanged

### Requirement: Room in the hook is won without loss
A change that shrinks the hook, the plugin script or the agent script SHALL keep the names, arguments and results of every hook call and every agent tool, so a published panel works with it, and SHALL remove no function, also none for agents. The byte bars SHALL NOT be raised.

#### Scenario: Same calls [unit]
- **WHEN** the installed hook is compared with the list of its calls
- **THEN** every call is there

#### Scenario: Bars [unit]
- **WHEN** the four files are built
- **THEN** each is within its bar

#### Scenario: Same answers of the agent tools [unit]
- **WHEN** the scripts are smaller
- **THEN** the tests of the tools and of the plugins pass without a change to them

#### Scenario: Shorter spelling [unit]
- **WHEN** a page script with `const` in code, in a text and in a regular expression goes through the production build
- **THEN** only the declarations read `let`, and the texts are unchanged

#### Scenario: Watch build [unit]
- **WHEN** a watch build runs
- **THEN** the page scripts are not rewritten
