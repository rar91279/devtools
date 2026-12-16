## Context

Code read on HEAD `e8fb83b0`:

- After Stop, `memory-tab.ts` calls `debugHost.originsOf(creationSites(result.stacks))` (distinct sites, heaviest stacks first, at most 2000) and passes the map to `mergeCreations` as `origins`, keyed by `siteKey(site)` = `url:line:column`.
- `mergeCreations` sets `where = origins.get(siteKey(site)) ?? site.url` per frame, `framework = FRAMEWORK_URL.test(where)`, and for a stack with no app frame names the cell from `frameworkArea(frames.find((frame) => frame.framework)?.where)`: the innermost framework frame only.
- `frameworkArea(url)` reads the package after `@aurelia/` or `/aurelia-`, or after `aurelia…/packages/`, and maps it through `AREAS` (router; templating; binding; DI); anything else is null, which draws plain "Framework".
- Round 55 Results: on the dev server the deps chunks are marked framework by URL already, and their maps name `../../@aurelia/expression-parser/src/ast.ts` and similar.

## Decisions

**D1 Measure first (task 1).** Start the v2 fixture's Vite dev server on a spare port (not 5173, not any port in the never-list), load the built extension, record creations around Show profile card and 3 × Add User, stop, and dump from the panel: each framework-only stack's frames as (raw URL, `siteKey`, `origins.get(siteKey)`, `frameworkArea(where)`), and which frame the current code reads for the area. Also note whether the deps URLs carry `?v=<hash>` and whether `originsOf` fetched the map at all (empty map, error, or partial). Same dump on the v2 production build and the v1 fixture as a control. Record in Results.

**D2 Fix by the cause (task 1.2).** Written into Results before any product edit; take only the branch the numbers need:
- (a) The map lookup misses (no origin for the deps sites): fix the key or the URL used for the map in the origin lookup (for example strip the `?v=` query in one place), not a second lookup path.
- (b) Origins are there but the innermost framework frame has no area (for example `@aurelia/platform` or `metadata`): name the area from the innermost framework frame that has one, `frames.map((f) => f.framework && frameworkArea(f.where)).find(Boolean)`, one expression in `mergeCreations`; add a package to `AREAS` only if a common one is missing.
- (c) Both: both one-place fixes.

**D3 Screenshot.** Run `e2e/docs/screenshots.spec.ts` filtered to the memory creations shot (production fixture as today), check the chips read "<kind> <created>", and rewrite the alt text from the image: the totals line, the chip labels and counts as shown, the selected frame and its creator line, the buttons, the flame graph rows. No "of" unless the shot shows a capped kind.

## Risks

- The dev server measurement needs a spare-port Vite server; if the e2e server isolation cannot start one, the developer runs `vite` from the fixture folder on a spare port for the measurement only and stops it after (never 5173).
- (b) may name a cell after an outer frame's area; that is the intent (the nearest known part of Aurelia) and the creator line stays as is.

## Results

### D1 measurement (task 1)

Spec `e2e/tests/dev-deps-area-devtools.spec.ts` (real DevTools, fresh profile; set `DEPS_MEASURE=1` to print the frames). It starts the v2 fixture's Vite dev server on 4194 (the same folder and deps cache as the user's 5173 server), records creations around Show profile card and 3 × Add User, stops, and reads `creations.stacks` and `creationOrigins` from the Memory tab. Two runs, and one more with a page reload after DevTools opened (`DEPS_RELOAD`, not kept).

| Fixture | Stacks | Origins | Framework-only | Innermost framework frame has an area | Cells with Hide framework frames on |
|---|---|---|---|---|---|
| v2 dev server (4194) | 21 | 73 | 9 | 9 of 9 | Framework (templating), Framework (binding) |
| v2 production (4174) | 21 | 73 | 9 | 9 of 9 | Framework (templating), Framework (binding) |
| v1 (4175) | 16 | 54 | 16 | 16 of 16 | Framework (templating), Framework (binding) |

Dev server frames as served and as mapped, for example:

- `_ViewFactory.create http://localhost:4194/node_modules/.vite/deps/chunk-OXGKXWHN.js?v=4ab66e1b` → `http://localhost:4194/node_modules/@aurelia/runtime-html/src/templating/view.ts` (templating)
- `onResolve …/deps/chunk-7JZSFYXC.js?v=4ab66e1b` → `…/node_modules/@aurelia/kernel/src/functions.ts` (DI)
- `CustomElementRenderer2.render …/deps/chunk-OXGKXWHN.js?v=4ab66e1b` → `…/@aurelia/runtime-html/src/renderer.ts` (templating)

The deps URLs carry `?v=<hash>`; `originsOf` loaded every map (no empty map, no error) and the `?v=` query does not break the lookup or the key. The reload run gave the same counts.

### Decision (task 1.2)

The measurement contradicts the proposal: K does not reproduce headless. Branch (a) is not needed: the map lookup works with the `?v=` query. No measured stack had an innermost framework frame without an area, so the measurement alone justifies no fix. Taken anyway: branch (b), one expression in `mergeCreations` (`src/panel/tabs/creation-flame.ts`), because the requirement "Framework area from mapped files" names the innermost framework frame *with* a known area, and a frame in a package without an area (for example `@aurelia/platform` or `@aurelia/metadata`) would otherwise hide the area of the frames around it. No package added to `AREAS`. Round 55's K was seen while the page could still run an older hook (the stale-hook-notice finding); it stays open for the manual check in branded Chrome on 5173 (checklist item 3).

After the fix (task 2.2): the dump again gave the same counts on all three fixtures and the cells Framework (templating) and Framework (binding); no framework-only cell read plain "Framework".

### Screenshot (task 3)

Retaken with `e2e/docs/screenshots.spec.ts -g "memory creations"` (v2 docs build on 4176) and checked by eye: the chips read All 69, Components 3, Views 3, Bindings 24, Subscriptions 39, no "of". The alt text in `memory.adoc` now describes the totals line, those chips, Hide framework frames checked, App.addUser selected (69 created, 100%, created by App.addUser()), Sources and Editor at the right, and the flame graph (App.addUser across the full width, get is… and get in… below). The user guide and `memory.adoc` read "Views 4" outside the limit sentence; their Framework sentence now says the area comes from the innermost frame whose package is known.
