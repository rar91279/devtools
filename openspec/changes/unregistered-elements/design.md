## Context
Chrome matches unknown hyphenated tags with `:not(:defined)`, so registered web components are out by themselves. `overview-tab.ts` builds `pageStatus`. architecture.md section 4: new on-demand hook call `getUnknownElements()`; new type `UnknownElement { tag, componentId, componentName, count }` in `src/shared/types.ts`.

## Verify first
- Both fixtures as they are must give an empty list. Also check `au-slot`, `au-compose`, `router-view` and `au-viewport`, containerless components, and elements with a leftover `au` record.
- Measure `build/hook.js`; stop and report over 1,000 bytes.

## Decisions
- One `querySelectorAll(':not(:defined)')` per document and shadow root that holds a component, without elements that have a custom element controller. From each match the search climbs to the nearest node a template was rendered into whose template wrote the tag, so a projected tag is named with the component that wrote it, not with the one that shows it. So `innerHTML` content and third-party widgets are not reported.
- One entry per tag and component definition, with a count, at most 50.
- Read with the Overview's other calls: when it is shown and when the tree changes. No timer, no mutation observer.
- Place: "This page", because it already lists only active states. No badge, no count elsewhere, no console output.
- Limits, said on the Overview page of the docs: a tag in a branch that is not rendered is not found; a web component that is defined later is listed until the next read.

## Noise review
Hidden when empty; no badge on the Overview tab.

## Risks
A tree with many components means many queries. If a page with 2,000 components needs more than 20 ms in the unit benchmark, use one query for the document and find the owner from there.

## As built
- One query per document instead of one per component: 2,000 components take a median of 12 to 16 ms in the unit benchmark in happy-dom (`UNKNOWN_BENCH=1 bun test tests/hook-unknown-elements.spec.ts`); a tree read takes 10 to 14 ms there. Not measured in Chrome.
- 898 hook bytes. A shared `hostedV2` helper replaced repeated `$au` lookups and pays for part of it.
- Aurelia 1 keeps the content of `if` and `repeat` in factories of their own, so every rendered view's own template is searched (`walkV1Owned` now also yields the views).
- An `enhance()` root is left out: its template is the live element, so nothing tells written content from added content.
- A component that is leaving the page, or whose `$au` is hidden by `refs.hideProp`, is still known, so it is not listed.
- The count stands in the tooltip only, together with what to do.
- Both built fixtures were read in happy-dom with the built hook: no entry on the plain pages nor with `?twoApps`, `?plugins`, `?flow` and `?hideProp` (Aurelia 2). `?nostore` (Aurelia 2) gives `store-panel`, the new `?nobadge` (Aurelia 1) `static-badge`.
