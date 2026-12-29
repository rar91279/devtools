## Context

After round 101 the native calls have short names and little code is repeated. A search of the minified files found only small repeats. The minifier keeps `const`, 1,784 times in `hook.js`, 159 in `hook-plugins.js`, 158 in `hook-agents.js` and 22 in `prehook.js`.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

All prototypes of the round together leave 1,756 bytes in `hook.js`, 225 in `hook-plugins.js` and 354 in `hook-agents.js`. The goal is what the scratch build reached: at least 3,000 bytes free in `hook.js`, 300 in `hook-plugins.js` and 300 in `hook-agents.js`.

## Verify first

1. The sizes at HEAD and after the change, with a real build.
2. That `let` and `const` behave the same here: a loop makes a new variable for each round with both, both have the same dead zone before the line, and TypeScript already refuses a second assignment.
3. Where the step has to stand in the build: after the wrapping of the hook and before the check of the bar and the build stamp.
4. That a text, a template text, a regular expression and a property called `const` stay as they are: replace by the positions of the parser, never by a search in the text.
5. That a watch build is left alone.
6. That the source map, if one is made for a page script, stays right: `const` and `let` differ by two characters.

## Decisions

- The positions come from the parser that Rollup brings (`this.parse`). No new dependency.
- The step is an exported function of `vite.config.mjs` beside `sizeBar`, so a unit test can call it.
- It is a shorter spelling in the built file, not a merge of code. The user was told and can say no; then merges by hand are the way, and the items are built in the order 4, 6, 2, 3, 5, 7, 8, 11, 12 until the room ends.
- The page scripts only. The panel has no bar.

## Risks

- A wrong place would break the hook: the step parses its own result once more and stops the build when that fails.
- Text that the hook hands to the page as code is inside a string and stays.
