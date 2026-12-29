## Context

`appFrame` decides by the URL of the generated file. In a bundle all frames have one URL. `SourceSites` in `source-sites.ts` asks the source map, and "Set from" in the Timeline already shows a place only once it is known.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. How many frames have to be asked until the first app frame, and that one file is asked once.
2. That `stack-trace` folds again after the original files are known, without moving the focus.
3. What `pipedActions` holds in aurelia-store for a dispatch and for `dispatchify`.

## Decisions

- Place first, then line: until every frame above the chosen one is known, the row shows no place. So no line jumps.
- A frame is framework code by its original file, or by its own URL when there is no map ("Framework frames fold by the original file").
- A script without a source map: the first frame not known as framework counts, as today.
- One helper finds the first app site; Problems, Timeline, Store and Messaging use it.
- The buttons follow the same site as the row.
- One folded frame reads "1 framework frame".
- In the middle of a stack a single framework frame stays a plain frame.

## Risks

- Errors keep their first line: a framework error thrown by Aurelia has its place in Aurelia; only when a later frame is the app's does the row name that.
