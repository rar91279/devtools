# Design

## Context

`src/sidebar/sidebar-debug-host.ts` returns `chrome.runtime.getManifest().version` for the Settings footer. Chrome's manifest `version` allows one to four dot-separated integers (0-65535); `version_name` is free text shown in `chrome://extensions` and the store. The last released version is `1.2.0` (git history of `manifest.json`); no tag exists locally.

## Decisions

**D1 Version pair.** For `X.Y.Z-rc.N`: `manifest.json` `version` `X.Y.Z`, `version_name` `X.Y.Z-rc.N`; `package.json` `X.Y.Z-rc.N`. For a final `X.Y.Z`: `version` `X.Y.Z`, no `version_name`. RC1: `2.0.0-rc.1`. This assumes RCs are not uploaded to the store (the final `2.0.0` must be higher than any uploaded number); if the user wants RC uploads, the RC gets a lower numeric version (for example `1.99.0.1`) and D1 changes (ASK USER).

**D2 Script.** `prepare-release.sh` validates `^[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$`, splits the numeric part, writes the pair with the existing `node -e` block, and prints the pair. No other step changes.

**D3 Workflows.** Both workflows use the same split; `chrome-store-deploy.yml` adds `if: ${{ github.event_name != 'release' || !github.event.release.prerelease }}` to the deploy job, and its `workflow_dispatch` refuses an `-rc.` input with a clear error.

**D4 Footer.** The debug host returns `manifest.version_name ?? manifest.version`.

## Copy

Settings footer: `Aurelia DevTools 2.0.0-rc.1` (today's form, the version part from D4). `docs/deployment.md` "Pre-releases": `Tag pre-releases vX.Y.Z-rc.N and mark them as pre-release on GitHub. The store workflow skips them; build and zip them locally.`

## Risks

- `npm version 2.0.0-rc.1` is valid semver; the workflows call it with the full string, which stays correct.
- The Antora site or README may print the version; item 8 checks.

## Build notes

- The version block lives in one place, `scripts/set-version.mjs`, called by `prepare-release.sh` and both workflows instead of three copies of `npm version` plus `node -e`. It writes `package.json` itself, so `npm version` is gone; `version_name` is placed right after `version`. `tests/set-version.spec.ts` runs it against temp copies (task 2.1).
- The deploy workflow refuses any `-` suffix (not only `-rc.`), since no other pre-release form is valid for this project.
- `prepare-release.sh` also compares `version_name || version` with `package.json`, suggests `X.Y.Z-rc.1`, and says to mark an RC as pre-release in its next steps.
- The two footer e2e checks (`aurelia1-devtools`, `performance-track-devtools`) matched `X.Y.Z` only; they now expect the version the built `dist/manifest.json` names (`builtVersion()` in `e2e/helpers/devtools-cdp.ts`).
- `openspec/specs/devtools-settings` names the `version_name` source for the footer.
