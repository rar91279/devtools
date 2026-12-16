## Context

Code read on HEAD `7ff29e79`:

- `createCreations().hit(kind, n)` counts every creation and takes `Math.floor(total / 10) - Math.floor(before / 10)` samples, so the first sample is the 10th creation. Stacks are trimmed to 32 frames, merged by kind and stack text, capped at 2000 stacks or 20 000 samples.
- `mergeCreations(stacks, { kind, hideFramework })` (`creation-flame.ts`) reverses each parsed stack (outermost first) and skips frames whose URL matches `FRAMEWORK_URL` when hiding; a stack with only framework frames adds to the root count and draws nothing. `FRAMEWORK_URL` matches `/@aurelia/`, `aurelia-*/dist|src/`, `node_modules/`, `jspm_packages/` and `chrome-extension:`.
- The detail row shows the selected cell's name, `file:line`, count and share, and Sources and Editor `nav-action`s whenever the cell has a site. The kind chips show only labels; `memory-tab` passes `stacks` and `unavailable`, not the totals.
- The Memory record button's text is the literal "Record creations"; Timeline and Profiler bind `${recording ? 'Stop' : 'Record'}`.
- `SourceLocator` (`src/sidebar/source-locator.ts`) maps a generated position to an original file through the page's source map, for Open in Sources and Open in editor.

## Decisions

**D1 Measure first (task 1).** Record creations around a few actions (show profile card, add a user, a route change) on spare ports: the v2 fixture as Vite dev server and as production build, the v1 fixture (webpack bundle). For each: the distinct frame URLs and how many frames each kind's stacks hold per URL; which frames `FRAMEWORK_URL` marks; whether any stack has an app frame at all (v1 repeats in a microtask, so probably not for bindings); for bundle URLs, whether the source map maps the frames to `node_modules/aurelia-*` or `@aurelia/*` sources and how many distinct positions one recording holds; the stack count and the time `mergeCreations` takes. Also note what a linked Aurelia checkout URL looks like if one is at hand (`~/Code/aurelia-core`), without changing the fixtures' dependencies. Record in Results; D3 takes only the steps the numbers need.

**D2 Sample the first of each kind (G).** `Math.ceil` instead of `Math.floor` in `hit`: samples at the 1st, 11th, 21st … creation. Same rate, so the sample count stays `ceil(total / 10)` per kind; one extra stack capture per kind per recording at most, inside the `HOOK_MEASURE` budget (A/B in QA). `CREATIONS_NOTE` keeps "sampled 1 in 10".

**D3 Framework frames (H).**
- (a) URL: extend `FRAMEWORK_URL` for the URL shapes D1 finds unmatched (expected: Aurelia packages served from outside `node_modules`, such as `/packages/<name>/dist/`), and add `frameworkArea(url)` in `src/shared/stack.ts` that names the package (`@aurelia/router` or `aurelia-router` → `router`, `runtime-html`/`templating` → `templating`, `runtime`/`binding` → `binding`, `kernel`/`dependency-injection` → `DI`; otherwise none).
- (b) Bundles, only if D1 shows one-file bundles with mixed frames: after Stop, the Memory tab maps each distinct bundle position once through the existing `SourceLocator` and classifies by the mapped source path with the same test; the result is a `Map<position, area | null>` passed to `mergeCreations`. No map, or a failed map: the frame counts as app (today's behaviour). Mapping runs once per recording, bounded by the distinct positions D1 counts; if that is above 2000 the change records it and maps only the frames of the 200 heaviest stacks.
- (c) With hiding on, a stack whose frames are all framework becomes one child of the root named `Framework (<area>)` (the area of its innermost framework frame), or `Framework` with no area, with no site; same-area stacks merge into one cell.

**D4 Creator line and links (H).** Each `FlameNode` keeps `creator`: the innermost app frame (name and `file:line`) of the heaviest stack through it, or the framework area when the stack has none, set during the merge at no extra pass. The detail row reads "created by <fn>() (<file:line>)" or "created by the framework (<area>)"/"created by the framework". The Editor `nav-action` renders only when the cell is not framework; Sources stays for framework frames (shown only with hiding off); a `Framework` cell has no site, so neither shows. Cell titles gain the creator line.

**D5 Chip counts and empty state (G).** `creation-flame` gets `@bindable totals` (from `creations.totals`); each kind chip reads `<label> <sampled> of <created>` (All: the sums), sampled from the stacks' counts for that kind. `emptyText` becomes "<n> <plural> created, none sampled (1 in 10). Record longer, or pick another kind." when the kind has creations, and "No <plural> created while recording." when it has none. With D2 the first text appears only when a recording was capped.

**D6 Stop label (F).** `memory-tab.html` button text `${recordingCreations ? 'Stop' : 'Record creations'}` in a `.btn-text` span, as Timeline does. Profiler already follows the rule; task 4.2 checks it and changes nothing if so.

## Risks

- Source-map work after Stop delays the flame on large apps; D3 (b) runs only when D1 needs it and is bounded.
- `ceil` changes which creations are sampled, so unit tests that count samples move (grep `count: 2`, `sampled` in the creation tests).

## Results

To be filled by the developer: D1 tables per fixture and build; `build/hook.js` size; `HOOK_MEASURE` A/B for a recording.
