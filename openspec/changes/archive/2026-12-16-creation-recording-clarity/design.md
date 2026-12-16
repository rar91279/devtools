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

**D5 Chip counts and empty state (G).** `creation-flame` gets `@bindable totals` (from `creations.totals`); each kind chip reads `<label> <sampled> of <created>` (All: the sums), sampled from the stacks' counts for that kind. `emptyText` becomes "<n> <plural> created, none sampled: sampling hit its limit." when the kind has creations, and "No <plural> created while recording." when it has none. With D2 the first text appears only when a recording was capped.

**D6 Stop label (F).** `memory-tab.html` button text `${recordingCreations ? 'Stop' : 'Record creations'}` in a `.btn-text` span, as Timeline does. Profiler already follows the rule; task 4.2 checks it and changes nothing if so.

## Risks

- Source-map work after Stop delays the flame on large apps; D3 (b) runs only when D1 needs it and is bounded.
- `ceil` changes which creations are sampled, so unit tests that count samples move (grep `count: 2`, `sampled` in the creation tests).

## Results

### D1 measurement (task 1)

Headless Chromium with `build/hook.js` evaluated in the page; recording around 3 × Add User and Show profile card (`?profile`), spare ports 4290 (v2 Vite dev server), 4291 (v2 production build, `dist-prod`) and 4292 (v1 webpack bundle). FW = matched by `FRAMEWORK_URL` today.

v2 dev server: totals 5 components, 1004 views, 1025 bindings, 1041 subscriptions; 8 stacks, 306 sampled; no component stack (5 < 10, finding G).

| URL | FW | frames | distinct positions |
|---|---|---|---|
| `/node_modules/.vite/deps/chunk-OXGKXWHN.js` | yes | 195 | 57 |
| `/node_modules/.vite/deps/chunk-7JZSFYXC.js` | yes | 8 | 1 |
| `/src/app.ts` | no | 4 | 1 |
| `/src/components/user-card.ts` | no | 1 | 1 |

Stacks with an app frame: subscription 3 of 5, binding 1 of 2, view 0 of 1. The Vite deps chunks name no package in their URL; their source maps do (`../../@aurelia/expression-parser/src/ast.ts`, …).

v2 production build: same totals, 8 stacks. Every frame is in `/assets/index-32Hkzkoh.js` (208 frames, 60 positions), so today every frame counts as app. Through its source map: 36 positions `@aurelia/runtime-html`, 21 `@aurelia/runtime`, 1 `@aurelia/kernel`, 1 `src/app.ts`, 1 `src/components/user-card.ts`.

v1: totals 5, 1008, 1015, 1020; 7 stacks, 303 sampled. Every frame is in `/dist/app.js` (146 frames, 52 positions), all counted as app today. Through the map all 52 positions are framework: `aurelia-templating-resources` 18, `aurelia-binding` 16, `aurelia-templating` 13, `aurelia-task-queue` 3, `aurelia-templating-binding` 2. No v1 stack has an app frame, as the e2e comment says (the repeat renders from a microtask).

`mergeCreations` took 0.3–1.2 ms per recording. No linked Aurelia checkout was at hand (`~/Code/aurelia-core` and `../aurelia-core` do not exist); its Vite URL shape is `/@fs/<path>/aurelia…/packages/<name>/dist/…`.

### Decision (task 1.2)

- **(a) needed, extended.** `FRAMEWORK_URL` also matches a linked checkout, `aurelia…/packages/<name>/(dist|src)/`. `frameworkArea(url)` names the area from the package name: router; templating (`runtime-html`, `template-compiler`, `templating`, `templating-resources`); binding (`runtime`, `expression-parser`, `binding`, `templating-binding`); DI (`kernel`, `dependency-injection`); otherwise none.
- **(b) needed, wider than designed.** One-file bundles hold mixed frames on the v2 production build and only framework frames on v1, so the source map decides. The measurement contradicts the design in one point: on the dev server the frames are already marked framework by URL, but the URL (`chunk-OXGKXWHN.js`) names no area, so the map is read for every distinct position, not only bundle positions. Positions per recording were 52–60, far below the 2000 limit; the limit is kept (positions of the heaviest stacks first, at most 2000).
- **(c) needed.** v2 dev has a framework-only view stack; every v1 stack is framework-only.
- **Frame opens in Sources, v1:** v1 has no app frame, so with hiding on there is no frame to pick; the v1 variant turns hiding off and picks `Repeat.insertView` as before.

### Build results

- `build/hook.js` 243,734 bytes (243,688 before this change, +46: the longer `FRAMEWORK_URL` and `Math.ceil`); the pre-hook is unchanged at 3,737 bytes. The source-map work runs in the panel after Stop, not in the hook.
- Not in the design: the flame graph is shown only once Stop has read the recording and mapped its sites, so the totals above it never show the last poll's numbers (the e2e found components at 0 for that moment).
- `HOOK_MEASURE` A/B against `7ff29e79` (round 55 QA, 3 runs each): 20 added users while Record creations runs, run medians v2 7.6/7.9/7.9 ms before and 8.1/8.5/8.9 ms after (about +0.6 ms, the extra first-of-kind stack), v1 8.5/7.7/6.8 before and 8.0/7.6/7.7 after; 500 clicks with Record creations 3.8-4.1 ms (v2) and 2.7-3.5 ms (v1) on both builds; install time and heap unchanged. `listContainers`: v2 411 B to 1,743 B, v1 542 B to 1,512 B, median 0.4 ms (v2) and 0.2 ms (v1) on both builds.
