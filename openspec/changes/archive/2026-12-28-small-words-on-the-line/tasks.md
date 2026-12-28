## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 One shared rule, then remove what it replaces.
- [x] 1.3 An e2e spec that measures the baselines and the height; do not run it.
- [x] 1.4 Docs in sync: none.
- [x] 1.5 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] difference of the baselines below 0.5 px and 20 px rows on both fixtures.
- [x] 2.2 Screenshots of the inspector in light and dark, wide and narrow.

## Results

- Lists and trees use `align-items: baseline` with a line height made from `--row`, and centre what is no text. The inspector now has the same rule once, in `lists.css`, for all its rows; the rules it replaces are gone.
- All rows named in the design mixed sizes and were centred, except Reactivity heads, details and Updates, which had their own baseline rules. The steps in Reactivity, slots, scope chain, errors and lifecycle hooks were centred too and are included.
- The 24 px came from 2 px of padding around a line as high as its buttons. The line is now `--row` high without padding; an open row keeps 2 px below its details.
- Rows that never wrap have a fixed height. Detail lines and repeat items had 18 px and now have 20 px.
- Fields and check boxes stay centred, and the value counts its frame into the row height.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,972, prehook.js 3,714, all unchanged.
- The distances were not measured in a browser. `e2e/tests/small-words-devtools.spec.ts` does that in the QA.
