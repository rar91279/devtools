## Why

Manual walkthrough round 55 (`docs/team/backlog.md` "## Manual walkthrough round 55 (2026-12-16)", "Old hook after an extension update"); user request, verbatim: "plan the next round". Roadmap "Next: round 56", order 2. Feature ids: `devtools-panel`, `elements-sidebar` (detection notices, round 22). Depends on nothing new.

DevTools installs the page hook only when the page has none (`installIn` in `src/devtools/devtools.ts`, `HOOK_PRESENCE_CHECK`). After an extension update, a page that stayed open keeps the old hook until it reloads, and panel code that reads newer hook fields fails quietly (for example `ownNames` in the Services tree counts, round 55). Reinstalling over the old hook would wrap framework methods a second time, so it is not an option.

## What Changes

- The hook carries its build stamp: `__au_devtools_installed__` holds a short string fixed at build time instead of `true` (still truthy, so every presence check keeps working).
- The panel and the Elements pane compare the page's stamp with the stamp they were built with; when it differs (an older hook, including every hook built before this change, which holds `true`), they show one line "The page runs an older inspector. Reload the page." with a "Reload page" button. Nothing reloads by itself and nothing reinstalls.
- The stamp is a hash of the hook's source files computed once in `vite.config.mjs`, so the separate hook and app builds agree without sharing a file, and a rebuild that does not touch the hook does not flag open pages.

Aurelia 1: the same hook and notice; works the same.

## Capabilities

### Modified Capabilities
- `detection-status-ui`: older inspector notice.

## Impact

- `vite.config.mjs` (one hash, one `define` in the hook and app modes), `src/hook/index.ts` (the stamp instead of `true`), `src/sidebar/sidebar-debug-host.ts` `getDetectionState` (one more field), `src/shared/types.ts` (`DetectionSnapshot.hookBuild`), `src/sidebar/devtools-shell.ts` and the shell templates (one notice line), a `declare const __HOOK_BUILD__` type.
- Unit tests for the shell notice; e2e on the built extension with a page that holds a hook stamped differently.
- `build/hook.js` grows by a few bytes; `HOOK_MEASURE` A/B against `e8fb83b0` in QA. The pre-hook (`build/prehook.js`) is not touched. No new dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is not touched.
