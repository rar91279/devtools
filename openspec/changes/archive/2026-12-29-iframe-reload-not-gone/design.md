## Context

`evalIn` calls `onSelectedFrameGone` on every `E_NOTFOUND` that is not from the discovery probe; `evalAt` adds the frame to `goneFrames`. `getFrameHosts()` reads the `src` of each iframe, `probeFrame(null).frames` the current address of the same-origin ones.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

## Verify first

1. Reproduce it in a unit test: one `E_NOTFOUND`, then an answer.
2. Which iframe it is: by the address it was loaded with or its current one. An iframe inside an iframe, and one that moved with `pushState` in another origin, may not be found: those keep today's behaviour.
3. Two iframes with the same address, one of them removed.
4. An `src` that is relative, empty or `about:blank`, and `srcdoc`.
5. That a failed read of the tree does not drop the open rows of the frame meanwhile (`expandedFrames` in `loadComponentTree`).
6. That the Elements pane (`selectionFrame`) and the discovery probe stay as they are.

## Decisions

- The wait is the one that exists: every 500 ms, at most 20 times. After that the iframe counts as gone.
- No sentence while it waits.
- One question for all evals that fail at once.

## Risks

- A page that keeps an iframe element without a document: it counts as gone 10 s later than today.
