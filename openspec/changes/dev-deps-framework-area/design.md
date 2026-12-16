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

_To fill: per fixture, the framework-only stacks' frames with URL, origin and area; whether the map loaded._

### Decision (task 1.2)

_To fill: the D2 branch and the code place._

### Screenshot (task 3)

_To fill: shot retaken, the new alt text._
