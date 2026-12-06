## Why

User feedback (2026-12-06, verbatim): "Memory tab measurements dosn't helped me while test ... as well as in previous run the say got to chrome and try find it out there". On the v2 fixture, Home → About → another page reported `home-page` and `about-page` as "still in memory after garbage collection" with "No reason found. Something else still refers to it; use Chrome's Memory panel to find what."

Investigation with real heap snapshots (CDP `HeapProfiler`, in a throwaway e2e) on both fixtures found two causes, both ours:

1. The Messages log of the hook kept every raw payload strongly (up to 500). Aurelia 1's router publishes `router:navigation:*` with the `NavigationInstruction`, whose `viewPortInstructions` hold every page view-model. Retaining path: `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline → publishTap → payloads (Map) → NavigationInstruction → viewPortInstructions.default.component.viewModel`.
2. `queryObjects` does not free these components. A probe with `WeakRef`s to `HomePage` and `AboutPage` after leaving them: still alive after two `queryObjects` calls (also in a later task), freed by `HeapProfiler.collectGarbage` and by allocating about 400 MB of short-lived arrays in the page (136 ms). After a heap snapshot (which collects like the CDP call) the check reported no leak on both fixtures.

No router caching by Aurelia showed up in either fixture once both causes were fixed; the existing "Kept for reuse by Aurelia" rules (cached `if` views, v1 router view cache) stay.

The counts table also answers no question by itself: it lists seven numbers per snapshot and a Change column, without saying which components came or went.

Roadmap feature id: `useful-leak-check` (round 14, from user feedback). Dependencies: none.

## What Changes

- The Messages log holds object payloads weakly. Log and Copy JSON of a freed payload say it is no longer in memory.
- Check collects garbage by allocation pressure in the page (at most 10 rounds, stops as soon as every removed component is freed) before the existing `queryObjects` call.
- New leak reasons: "Selected in the Elements panel ($0)" and "Still referenced from <path>", found by a bounded search from the page's own `window` properties and the app's root services.
- With no reason found, the row says what to do in Chrome's Memory panel, naming the class to type into the Class filter.
- "Log to console" logs a `WeakRef`, so it no longer keeps the component in memory.
- The Memory tab shows one summary line above the table: on the first snapshot what is on the page by component name, after that what changed since the previous snapshot by component name.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `leak-check`: MODIFIED "Garbage collection from the panel", "Leak reasons", "Leak reason words", "Check results"; ADDED "Collection by allocation", "Retaining path", "Weak console log", "No reason help".
- `memory-inspection`: MODIFIED "Memory counts contract" (`componentNames`).
- `memory-tab`: ADDED "First snapshot summary", "Change summary".
- `message-bus-inspection`: ADDED "Weak message payloads".

## Impact

`src/hook/message-log.ts`, `src/hook/leaks.ts`, `src/hook/memory.ts`, `src/hook/install.ts`, `src/shared/types.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/panel/tabs/leak-check.ts|html`, `src/panel/tabs/memory-tab.ts|html|css`, specs, user guide "Memory tab", Antora `memory.adoc`, memory screenshots, e2e `leak-check-devtools.spec.ts`, `memory-devtools.spec.ts`.
