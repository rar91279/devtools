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

_To fill: (a) what breaks with the old hook; (b) hash time and bytes; (c) shared files in the hook bundle and the file set chosen._

### Sizes and cost (task 4)

_To fill: `build/hook.js` bytes before and after; pre-hook bytes (unchanged); `HOOK_MEASURE` A/B against `e8fb83b0`._
