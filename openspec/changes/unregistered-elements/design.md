## Context
Chrome matches unknown hyphenated tags with `:not(:defined)`, so registered web components are out by themselves. `overview-tab.ts` builds `pageStatus`. architecture.md section 4: new on-demand hook call `getUnknownElements()`; new type `UnknownElement { tag, componentId, componentName, count }` in `src/shared/types.ts`.

## Verify first
- Both fixtures as they are must give an empty list. Also check `au-slot`, `au-compose`, `router-view` and `au-viewport`, containerless components, and elements with a leftover `au` record.
- Measure `build/hook.js`; stop and report over 1,000 bytes.

## Decisions
- For each rendered component: `querySelectorAll(':not(:defined)')` on its host and shadow root, without elements that have a custom element controller, and only tags that the component's own template wrote. So `innerHTML` content and third-party widgets are not reported.
- One entry per tag and component definition, with a count, at most 50.
- Read with the Overview's other calls: when it is shown and when the tree changes. No timer, no mutation observer.
- Place: "This page", because it already lists only active states. No badge, no count elsewhere, no console output.
- Limits, said on the Overview page of the docs: a tag in a branch that is not rendered is not found; a web component that is defined later is listed until the next read.

## Noise review
Hidden when empty; no badge on the Overview tab.

## Risks
A tree with many components means many queries. If a page with 2,000 components needs more than 20 ms in the unit benchmark, use one query for the document and find the owner from there.
