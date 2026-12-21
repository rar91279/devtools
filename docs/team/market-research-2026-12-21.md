# Market research, 2026-12-21

Done from scratch on 2026-12-21; the earlier research reports were dropped. Two parts: the competitors (public store listings, changelogs, docs, npm and GitHub numbers) and the open feature requests for Aurelia tooling (aurelia/devtools, the old v1 inspector repos, aurelia/aurelia and the v1 framework repos, Discourse, Stack Overflow, Reddit). Claims marked (unverified) could not be confirmed from a source.

## 1. Market size

- Aurelia downloads per week (npm, 14-20 Dec 2026): `aurelia` (v2) 13,835, about 3x a year earlier; `aurelia-framework` (v1) 17,624; `aurelia-binding` 31,252; `@aurelia/router` 12,987; `@aurelia/state` 1,311. v1 and v2 are now about equal, so supporting both stays right.
- For scale: `vue` 29.6M, `@angular/core` 9.3M, `ember-source` 436K, `@builder.io/qwik` 57K. Aurelia is a few thousand active developers, nearer Ember or Qwik than Svelte.
- Aurelia 2 is at 2.0.0-rc.2 (4 Aug 2026), with no stable release yet.
- The only Chrome Web Store listing is "Aurelia Inspector" 1.2.0 (2 Sep 2026): 129 users, 3 ratings. 2.0.0 is not published.

## 2. Competitors

| Tool | Chrome Web Store | Firefox | 2025-2026 news |
|---|---|---|---|
| React DevTools | 5M users, 3.6 stars | ~158K daily | 8.0 (Sep 2026): Timeline tab removed in favour of React tracks in the Performance panel; React pane in Elements; Suspense tab with "suspended by" causes; experimental `react-devtools-cdt-mcp` with 12 agent tools |
| Vue DevTools | 1M users, 2.1 stars | ~54K daily, stuck at 7.7.7 | v9 rc (Dec 2026) rebuilt on Vite DevTools/Devframe: command palette, reactivity graph, search filters and favorites, frame-aware iframes, selection kept after reload; Timeline export still missing |
| Angular DevTools | 300K users, 3.1 stars | ~8.6K daily | signal graph, injector tree with the resolution path, router tree and table, `@defer` blocks, change-detection analyzer, breakpoints on signal consumers, signal and DI tools for agents |
| Svelte | old extension deprecated (Nov 2026), never supported Svelte 5 | | replaced by a Vite DevTools plugin |
| Ember Inspector | 30K, 4.7 stars | 831 daily | open in editor (Apr 2026); slow releases |
| Preact, Solid, Lit, Qwik | 4K-6K or none | | signals in Preact; Lit has only unofficial tools; Qwik ships a Vite plugin |
| Redux DevTools | 1M, 4.3 stars | ~38K daily | reliability work; its protocol is the standard other stores speak |
| TanStack Devtools | in-app panel, alpha | | one embedded panel with plugins for six frameworks |

Chrome itself: custom Performance tracks are now searchable (Chrome 153/154); AI assistance on Gemini 3 with "Copy to coding agent"; source map scopes. chrome-devtools-mcp is at 1.17 (about 3.7M npm downloads a week); its third-party tools API (June 2026) is what AureliaDevTools' agent tools use, and `performance_analyze_custom_track` (Dec 2026) lets agents read Aurelia's Performance tracks.

Common complaints across all stores: the app is not detected, memory and CPU overhead, and breakage after Chrome updates. Ratings are poor across the board (Vue 2.1, Angular 3.1, React 3.6), so reliability is the clearest way to stand out.

## 3. Feature comparison

✓ has it, ~ partial, – none found.

| Capability | React | Vue v8/v9 | Angular | AureliaDevTools |
|---|---|---|---|---|
| Component tree, picker, inline edit | ✓ | ✓ | ✓ | ✓ |
| Elements-panel pane | ✓ (8.0) | – | – | ✓ |
| Sources-panel pane | ✓ | – | – | ✓ |
| Reactivity or signal graph | – | ✓ (v9) | ✓ | ~ Reactivity list, no graph |
| Why did it update | ✓ | ~ | ✓ | ✓ |
| Pause or log on change | – | – | ✓ | ✓ |
| DI view | – | – | ✓ | ✓ |
| Router | – | ✓ | ✓ | ✓ |
| Store with time travel | – | ✓ (Pinia) | – | ✓ |
| Event bus, i18n, validation, leak check | – | event timeline only | – | ✓ |
| Performance panel tracks | ✓ | (unverified) | ✓ | ✓ |
| SSR and hydration | ✓ | ~ | ✓ | ✓ |
| Command palette, search filters | – | ✓ (v9) | – | ✓ |
| Agent tools | ✓ library | community | ✓ | ✓ experimental |
| Plugin API | – | ✓ | – | ✓ experimental |
| iframes | ✓ | ✓ (v9) | ~ | ~ one frame at a time outside Components |
| Firefox | ✓ | ✓ (lagging) | ✓ | – |
| Standalone or in-app | ✓ | ✓ (Vite) | – | – |
| On a public store | ✓ | ✓ | ✓ | old 1.2.0 only (publishing is the upstream maintainer's call) |

Agent tools are built (nine experimental `aurelia_*` tools over chrome-devtools-mcp). Where others go further: React gives agents the owner chain, the source location of a component and a report per render, with a lighter set-up (a library import, no DevTools open); Angular gives agents its signal and DI graphs.

Ahead: breadth in one tool, three surfaces, Aurelia 1 and 2 in one extension, Timeline save and load, the `aurelia_issues` triage tool for agents, and a Performance track that agents can now read.

## 4. Feature requests

Demand is low overall: few issues have more than 5 reactions. Nearly everything asked for since 2016 is built: Map and Set, live values with change marks, getter values, repeat and override context, store as global (`$au0`), the Elements pane, iframes, the Store tab with Redux DevTools still working, the Performance track, the picker, plugin tabs and opting out.

Open, ranked by demand:

| # | Request | Demand | Status | Feasibility |
|---|---|---|---|---|
| R1 | Publish on the Chrome Web Store ([Discourse 4042](https://discourse.aurelia.io/t/aurelia-inspector-for-chrome-has-disappeared/4042), [6364](https://discourse.aurelia.io/t/aurelia-2-devtools-no-longer-available/6364), [devtools #19](https://github.com/aurelia/devtools/issues/19)) | 4,902 views, 67 likes; 519 views | not published (MV3 build exists) | not a gap: publishing is the decision of the aurelia/devtools maintainer, who can pull this work and publish it |
| R2 | Firefox version (aurelia/inspector #12, brandonseydel #3) | 5 thumbs up, asked twice | not built (Edge works) | medium to large: Performance track, `openResource` and the service worker need Firefox fallbacks; a second e2e target |
| R3 | A plain element's own bindings ([devtools #18](https://github.com/aurelia/devtools/issues/18)) | open, 1 user | partly: the pane shows the containing component; Internals › Template lists all its bindings | hook only: mark the bindings whose target is `$0` |
| R4 | Which binding called a value converter ([Discourse 6430](https://discourse.aurelia.io/t/debugging-from-a-value-converter/6430), aurelia #2157) | 11 posts, 7 likes | partly: Resources shows where it is used | hook: the v2 caller argument from #2157; v1 partial |
| R5 | Dirty-checking diagnostics (aurelia #681 RFC) | maintainer RFC | not built | hook only: v1 `DirtyChecker.tracked`, v2 `IDirtyChecker` |
| R6 | Step into binding expressions ([Discourse 3344](https://discourse.aurelia.io/t/au2-debugging-data-binding-dev-time-and-or-runtime/3344)) | 798 views | partly: Pause when it changes | needs framework support |
| R7 | Right-click "Inspect in Aurelia" (devtools #1) | 1 thumbs up | not built; the picker covers it | needs the `contextMenus` permission; low value |
| R8 | Apps inside other extensions' pages (aurelia/tools #40) | 2016 | not built | blocked by Chrome |

Pain points nobody files as a request but that recur on Discourse:
- "Why isn't my view updating?" is the most common help topic (Discourse 264, 1229, 3088, 4891, 6517, 6583): an unobserved field or index write, a Map mutation, a getter that never re-runs. AureliaDevTools shows what did update, not what is not observed. A "not observed" or "dirty-checked" mark on the property would answer it directly (joins R5).
- Errors without a component name (framework #926, still open): mostly covered; module-load and router import errors still arrive without component context.
- Chrome or DevTools interference blamed on the extension (Discourse 6542, a Chrome 140-142 bug): a troubleshooting note would help.

## 5. Recommendations

1. "Not observed" and "dirty-checked" marks (R5 and the top pain point): hook code only, small to medium. The answer to the most common question.
2. The selected element's own bindings in the Elements pane (R3, the only open GitHub request for v1).
3. Converter caller in the Timeline or Updates (R4), v2 first.
4. A dependency graph view of the Reactivity data, as Angular and Vue v9 have, if the data allows it; check first.
5. Reliability before features: detection, overhead and Chrome-update breakage dominate every competitor's reviews.
6. Firefox (R2): asked twice, but expensive to keep current (Vue's Firefox build is 1.5 years behind).

Not recommended now: a standalone or Vite-hosted mode (Aurelia apps use Vite, but this is a second product), the context menu (R7, needs a permission and is excluded by the user), and stepping into expressions (R6, needs the framework).

Not checked: Chrome Web Store reviews of the Aurelia listing (blocked by a consent page); the "built" statuses come from the user guide and specs, not a browser run.
