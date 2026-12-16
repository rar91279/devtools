## Why

Manual walkthrough round 55 (`docs/team/backlog.md` "## Manual walkthrough round 55 (2026-12-16)"): finding K and the open docs screenshot; user request, verbatim: "plan the next round". Roadmap "Next: round 56", order 3. Feature id: `memory-creation-flamegraph` (round 51), extended by `creation-recording-clarity` (round 55). Depends on nothing new.

- **K.** On the Aurelia 2 Vite dev server (5173), a framework-only creation stack reads plain "Framework", not "Framework (<area>)". The frames are in `node_modules/.vite/deps/chunk-*.js`, whose URL names no package; round 55 reads each distinct position through the page's source maps after Stop (`originsOf`) and takes the area from the original file, but this was checked headless only on the preview builds. Not measured yet on the dev server: the map may not load or key (`?v=` query on the deps URL), or the innermost framework frame may map to a package without an area (`frameworkArea` reads only the first framework frame).
- **Screenshot.** `memory-creations.png` and its alt text in `docs/antora/modules/ROOT/pages/memory.adoc` still show the round 55 "of" chips ("Views 1 of 3"); since `ffcd08fa` Record creations keeps every stack and the chips read "Views 3".

## What Changes

- Measure first on the v2 fixture as Vite dev server on a spare port (never 5173): what `originsOf` returns for the deps frames and which frame `frameworkArea` reads.
- Then the smallest fix the numbers name. Expected candidates: strip the query before the map lookup or the site key; take the area from the innermost framework frame that has one instead of the first framework frame; add a missing package to the area table. No detection by function name.
- Retake `memory-creations.png` with the existing screenshot spec and rewrite its alt text to what the shot shows.

Aurelia 1: works as before (the webpack bundle's map already names `aurelia-*` packages); checked once after the fix.

## Capabilities

### Modified Capabilities
- `memory-tab`: the area of a framework-only cell comes from mapped files, Vite dev server deps chunks included.

## Impact

- `src/shared/stack.ts` (`frameworkArea` or the site key) or `src/panel/tabs/creation-flame.ts` (which frame names the area) or the origin lookup behind `originsOf`, decided by task 1.
- Unit tests in the creation flame and stack specs; e2e on a dev-server fixture run only if the e2e servers already offer one on a spare port, otherwise the measurement script in task 1 is the check.
- `docs/antora/modules/ROOT/images/memory-creations.png`, `memory.adoc` alt text.
- No hook change, no new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is not touched.
