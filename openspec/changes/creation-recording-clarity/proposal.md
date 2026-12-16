## Why

Manual walkthrough of 2026-12-16 in branded Chrome (`docs/team/backlog.md` "Manual walkthrough 2026-12-16"); user decision, verbatim: "plan findings A-I in next round". Roadmap "Next: round 55", order 3. This change covers the Memory › Record creations findings F, G and H.

- **F.** While recording, the Memory button still reads "Record creations", only its icon turns to ■ and it shows pressed. Timeline reads "■ Stop" while recording; Profiler already does the same ("Stop").
- **G.** Creations are sampled 1 in 10 per kind, counted from the 10th (`Math.floor(total / 10)` in `src/hook/creations.ts`), so a kind created fewer than 10 times has no sample. The summary said "4 components, 4 views, 14 bindings and 21 subscriptions created, 3 sampled" while the Views chip said "No views sampled. Record longer, or pick another kind.", which reads as a contradiction.
- **H.** The creation stacks the user saw are almost all framework frames (`_Batch._invoke`, `_Controller.bind`, `astEvaluate2`, router internals), although "Hide framework frames" is on by default. "Open in sources" on them helps nothing and "Open in editor" on a `node_modules/.vite/deps` frame makes no sense. Reading the code: frames are told apart only by URL (`FRAMEWORK_URL` in `src/shared/stack.ts`), which cannot work for one-file bundles (the v2 production fixture, the v1 webpack bundle) and misses framework code served from outside `node_modules` (for example a linked Aurelia checkout under `/@fs/…/packages/…/dist/`). With hiding on, a stack with no app frame adds width to the root and draws no cell. Not measured yet.

## What Changes

- **F.** The Memory record button reads "Stop" while recording, as in Timeline and Profiler (icon, pressed state and disabled rules unchanged).
- **G.** The hook samples the 1st, 11th, 21st … creation of each kind (same 1 in 10, the same sample budget and caps), so every kind created at least once has a sample. The kind chips show sampled of created ("Views 1 of 4"); the empty state says "<n> <kind> created, none sampled (1 in 10). Record longer, or pick another kind." or, with none created, "No <kind> created while recording."
- **H.** Measure first what the stacks hold on both fixtures, dev server and production build. Then: framework frames are recognised in dev servers, linked packages and one-file bundles (by URL, and for bundles by the source map the panel already reads for Open in Sources); with "Hide framework frames" on (the default), a stack with no app frame is drawn as one cell "Framework (<area>)" (router, templating, binding, …, or plain "Framework" when the area is unknown); the frame detail names the creator, "created by App.toggleProfile() (app.ts:42)" (the innermost app frame of the heaviest stack through the cell) or "created by the framework (<area>)"; "Open in editor" shows only on app frames, and a "Framework" cell offers no links.

## Capabilities

### Modified Capabilities
- `memory-tab`: Stop label, chip counts, empty state, framework cells, creator line, editor link on app frames only.
- `memory-inspection`: the first creation of each kind is sampled.

## Impact

- `src/hook/creations.ts` (one expression), `src/panel/tabs/memory-tab.html|ts`, `src/panel/tabs/creation-flame.ts|html|css`, `src/shared/stack.ts` (framework URL and area, decided by task 1), possibly `src/sidebar/source-locator.ts` reuse for bundle frames.
- Unit tests `tests/hook-creations*.spec.ts`, the creation flame and memory tab tests; e2e `memory-creations-devtools.spec.ts` on both fixtures.
- No new dependency, permission or manifest change; the pre-hook is not touched; `HOOK_MEASURE` budget kept (at most one extra stack per kind per recording); `e2e/fixtures/aurelia-app/package.json` is not touched.
