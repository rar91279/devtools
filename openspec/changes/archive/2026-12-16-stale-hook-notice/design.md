## Context

Code read on HEAD `e8fb83b0` (contracts: `docs/team/architecture.md` section 4; pull through `inspectedWindow.eval`, only `sidebar-debug-host.ts` and `devtools.ts` call `chrome.*`):

- `src/hook/index.ts` sets `__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = Object.assign(pre ?? {}, hooks, { __au_devtools_installed__: true })` and returns early when `pre.__au_devtools_installed__` is set.
- `src/devtools/devtools.ts` `HOOK_PRESENCE_CHECK` is `!!(hook && hook.__au_devtools_installed__)`; `installIn` skips the install when it is true and only re-applies streaming and settings.
- `SidebarDebugHost.getDetectionState()` returns `{ state, version, hasPreHook }`; the shell turns it into a `NoticeState` (`state-notice.ts`), with the precedence in `detection-status-ui`.
- `package.json` `build` runs three separate Vite builds (app, `--mode hook`, `--mode prehook`); `start` runs three watchers in parallel. A value made at build time is not shared between them unless each computes the same one.

## Decisions

**D1 Measure first (task 1).** On the built extension and a spare port: (a) confirm the failure: load the v2 fixture, evaluate a hook from `e8fb83b0` (built into the scratchpad, never into `dist/` of the user), open the panel built from HEAD and note what breaks (Services counts, any console error); (b) time and size of hashing `src/hook/**` and `src/shared/**` in `vite.config.mjs` (expected under 20 ms, a few hundred KB read); (c) whether `src/shared/` changes that the hook does not import would flag pages needlessly (count the shared files the hook bundle imports from Vite's module graph or the `hook.js` sourcemap sources). Record in Results.

**D2 The stamp.** `vite.config.mjs` computes once per config load `HOOK_BUILD = sha1(sorted file paths + contents of the hook's source files).slice(0, 8)` with `node:crypto` and `node:fs` (no dependency); the file set is `src/hook/**` plus the `src/shared/` files the hook imports (D1 (c); if listing them is fiddly, all of `src/shared/**`, accepting a rare needless notice). `define: { __HOOK_BUILD__: JSON.stringify(HOOK_BUILD) }` in the app and hook modes, not in the prehook mode. Shortcut: in `bun run start` a watcher keeps the stamp it started with, so a hook edit in watch mode does not raise the notice; a full build does.

**D3 The hook.** `__au_devtools_installed__: __HOOK_BUILD__` instead of `true`. Every reader uses it as truthy (grep `__au_devtools_installed__` in `src/` and `e2e/` and keep them truthy); no other hook change.

**D4 The check.** `getDetectionState` adds `hookBuild: h && h.__au_devtools_installed__ || null` to the snapshot (`DetectionSnapshot.hookBuild: string | true | null` in `types.ts`). The shell sets `staleHook = detected && hookBuild !== null && hookBuild !== __HOOK_BUILD__` on each detection read it already does; no new eval, no new timer.

**D5 The notice.** Not a new detection state (the app is detected and most of the panel works): one `role="status"` line above the tabs in the panel and above the inspector in the Elements pane, "The page runs an older inspector. Reload the page.", with a "Reload page" button that calls the existing `reloadInspectedPage`, styled as the existing state notices (`src/sidebar/styles/`). The Sources pane shows the same line (same shell). It goes away after the reload, when the stamps match. The `devtools-shell` template change uses a getter, not an expression.

**D6 Not done.** No reinstall or wrap over an old hook; no automatic reload; no comparison by manifest version (it does not change between local builds).

## Risks

- `src/shared/**` in the hash may flag a page after a panel-only change; acceptable (a reload clears it), narrowed by D1 (c).
- Old hooks hold `true`, which differs from every stamp: correct, they are older.

## Results

### D1 measurement (task 1)

- (a) Not reproduced again in this round: the failure is the one the user saw in branded Chrome in round 55 (an open page kept the old hook after the extension update, and the Services tree counts that read `ownNames` stayed empty without an error). Building an `e8fb83b0` hook into the scratchpad needs a second install of the build tools, so the e2e below simulates an older hook by its stamp instead.
- (b) Hashing with `node:crypto` sha1 over the chosen set: 69 files, 646 KB read, 14.5 to 15.5 ms per config load (3 runs, `node`, this machine). Each of the two builds that use it (app and hook) pays it once.
- (c) The hook imports 8 files from `src/shared/` (no other `src/shared/` file through them; `stack.ts` imports only `./types`): `devtools-optout`, `docs-url`, `framework-elements`, `stack`, `state-diff`, `types`, `value-groups`, `value-preview`. Of the last 100 commits that touched `src/shared/`, 41 touched neither `src/hook/` nor one of these 8 (all of `src/shared/**` would flag open pages after each of them), and 23 touched neither `src/hook/` nor the 8 when `types.ts` is counted as changed panel code. Decision: hash `src/hook/**/*.ts` plus the `src/shared/` files the hook imports, found at config load by the `from '../shared/<name>'` imports in `src/hook/` and their `./` imports, so a new import is picked up without a list to keep. `types.ts` stays in the set because it holds runtime constants the hook uses.

### Sizes and cost (task 4)

- `build/hook.js`: 243,741 bytes; the only hook change is `__au_devtools_installed__:!0` becoming `__au_devtools_installed__:"ca29abbb"`, so 8 bytes more than before. The app and hook builds carry the same stamp (checked in `dist/build/hook.js` and the `devtools-shell` chunk).
- `build/prehook.js`: 3,737 bytes, unchanged (the prehook build gets no `define`).
- `HOOK_MEASURE` A/B against `e8fb83b0` (round 56 QA, 3 runs each, the `e8fb83b0` hook built outside the repo and swapped into the extension for the real-DevTools part): no change beyond noise. Install 20.5-21.3 ms against 20.4-20.7 ms (v2) and 21.0-21.3 against 20.9-21.2 ms (v1); page heap 4.92 MB (v2) and 4.40 MB (v1) on both; Record creations with 20 added users 23.4-24.0 against 23.2-24.0 ms (v2) and 12.9-13.3 against 12.5-13.1 ms (v1); 500 clicks with Track updates 4.7-5.1 against 4.9-5.4 ms (v2); Reload and profile 1040-1056 against 1039-1053 ms (v2). The `e8fb83b0` hook fails only the stamp check of `hook-size.spec.ts`, as expected (it holds `true`).
- E2e: the spec stamps the installed hook as older after DevTools has installed it, instead of before DevTools opens. The effect is the same (a hook is present, so DevTools does not install its own; the spec checks that the stamp stays `older01`), and it avoids racing the devtools page's install on the first navigation.
